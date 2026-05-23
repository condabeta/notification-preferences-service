# Notification Preferences Service

Single source of truth for per-user notification routing. Given a `(userId, notificationType, channel, region, datetime)` it returns `allow` / `deny` with a short reason — taking defaults, user overrides, quiet hours and global policies into account.

Stack: **TypeScript · Node.js 20+ · Express · PostgreSQL · Vitest**.

---

## Quick start

### 1. Prerequisites

- Node.js ≥ 20
- Either Docker (for the bundled Postgres) or a local Postgres 14+

### 2. Install

```bash
npm install
cp .env.example .env
```

### 3. Start PostgreSQL

```bash
docker compose up -d postgres
```

Or point `DATABASE_URL` in `.env` at any reachable Postgres instance. If port 5432 is already taken on your host, change the left-hand side of the port mapping in `docker-compose.yml` (e.g. `"5433:5432"`) and update `DATABASE_URL` to match.

### 4. Run migrations

```bash
npm run migrate
```

### 5. Run the service

```bash
npm run dev        # ts-node-dev with hot reload
# or
npm run build && npm start
```

The service listens on `http://localhost:3000` (override with `PORT`).

### 6. Run tests

```bash
npm test
```

Tests use **in-memory repositories** and do **not** require a running database, so the suite is fast and CI-friendly. Postgres is exercised end-to-end via `npm run dev` + the API.

---

## API

All endpoints accept and return JSON.

### `GET /users/:id/preferences`

Returns the user's effective preferences. If the user has never been seen, the service answers with the **default preferences** without writing anything to the database.

```json
{
  "userId": "user-1",
  "preferences": {
    "transactional_email": { "email": { "enabled": true } },
    "marketing_email":     { "email": { "enabled": false } },
    "...": "..."
  },
  "quietHours": null,
  "updatedAt": "2026-05-23T10:00:00.000Z"
}
```

### `POST /users/:id/preferences`

Idempotent update. Body may include any combination of `updates` and `quietHours`.

```json
{
  "updates": [
    { "notificationType": "marketing_email", "channel": "email", "enabled": false }
  ],
  "quietHours": { "start": "22:00", "end": "08:00", "timezone": "Europe/Berlin" }
}
```

- Set `"quietHours": null` to clear quiet hours.
- Omit `quietHours` entirely to leave them untouched.
- Re-sending the same body produces the same state (scenario 5).

### `POST /evaluate`

```json
{
  "userId": "user-1",
  "notificationType": "marketing_email",
  "channel": "email",
  "region": "EU",
  "datetime": "2026-05-21T21:30:00Z"
}
```

Response:

```json
{ "decision": "deny", "reason": "blocked_by_global_policy" }
```

`reason` is one of: `allowed_by_user_preference`, `allowed_by_default`, `denied_by_user_preference`, `denied_by_default`, `blocked_by_global_policy`, `blocked_by_quiet_hours`.

### `GET /policies` / `POST /policies`

Manage global deny-rules.

```json
{
  "id": "eu-marketing-sms",
  "notificationType": "marketing_sms",
  "channel": null,
  "region": "EU",
  "action": "deny",
  "description": "EU bans marketing SMS"
}
```

`null` on `notificationType` / `channel` / `region` means "matches anything". Order of precedence on conflict is "first match wins" — fine for the assignment, but see *Next steps*.

### `GET /health`

Liveness probe.

---

## Architecture

```
src/
  domain/           # pure business types + evaluation engine (no I/O)
    types.ts        # NotificationType, Channel, Region, UserPreferences, ...
    defaults.ts     # default preferences for new users + transactional helper
    quietHours.ts   # timezone-aware quiet-hours arithmetic (luxon)
    evaluator.ts    # the actual allow/deny decision tree
  application/      # use cases that orchestrate domain + repos
    preferencesService.ts
    evaluationService.ts
    policyService.ts
  infrastructure/   # I/O — Postgres, logging
    db/             # pg pool + migration runner
    repositories/   # Pg* and InMemory* repository implementations
    logging/        # pino logger
  api/              # HTTP transport
    schemas.ts      # zod validation
    routes/         # express routers per resource
    app.ts          # buildApp(deps) — easy to wire from tests
  server.ts         # composition root
migrations/
  001_init.sql
tests/
  unit/             # quietHours, evaluator
  integration/      # full HTTP scenarios via supertest + in-memory repos
```

### Key decisions

- **Hexagonal-ish layering.** The evaluator is a pure function over `(input, user, policies)` — no clock, no DB, no HTTP. The application layer reads from repositories and calls the evaluator; the API layer only handles HTTP concerns. This is what makes the scenario tests so short.
- **Repository abstraction with two impls.** `PgPreferencesRepository` and `PgPolicyRepository` are used by the real server; the in-memory ones power the test suite. Tests don't need Postgres, but the wiring is identical, so what the tests cover is what the server actually runs.
- **Defaults are merged on read.** When a user has only overridden a single channel, the rest of the matrix comes from `DEFAULT_PREFERENCES` rather than being copied into their row. This keeps user rows small and lets us change defaults globally later.
- **Quiet hours are `(HH:mm, HH:mm, IANA tz)`** evaluated via Luxon so DST and overnight windows (`22:00–08:00`) work correctly. Transactional notifications are explicitly exempt — quiet hours only suppress non-critical traffic.
- **Idempotency** is structural: an update is `(state, patch) → new state`, and the same patch on the same state produces the same new state. We rely on Postgres `INSERT ... ON CONFLICT DO UPDATE`, not on storing a request fingerprint.
- **Validation at the edge.** `zod` schemas in `api/schemas.ts` reject malformed payloads before they reach the application layer; the domain types stay clean.
- **Structured logging.** Every preference change and every evaluation decision logs a JSON event with stable field names (`event: 'preferences_updated' | 'evaluation_decision'`) — ready to be scraped or shipped to an aggregator.

### Decision order in the evaluator

1. **Global policy match** → `deny` with `blocked_by_global_policy`.
2. **User pref present** → its `enabled` flag wins.
3. **Otherwise default pref** → fall back.
4. If the effective answer is `enabled: true` **and** quiet hours apply **and** the notification is non-transactional → `deny` with `blocked_by_quiet_hours`.
5. Else → `allow`.

This order is what scenarios 3 and 4 in the brief require: a global ban beats a user opt-in, and quiet hours beat a user opt-in for marketing channels but not for transactional ones.

---

## What I would do next, on the road to production

- **Audit log of preference changes.** Append-only table keyed by `(userId, version)` so we can show users a history and replay state. Today we only keep current state.
- **Policy precedence.** Right now "first match wins" on `GET /policies` ordering. A real system would need explicit priority, plus per-tenant overrides and allow-policies (not only deny).
- **Caching.** A short-TTL cache on `(userId)` and a longer one on the policy set — `/evaluate` will dominate traffic and is read-heavy.
- **Concurrency.** Add optimistic locking (`updated_at` or a version column) to `POST /users/:id/preferences` so concurrent updates from two devices don't silently overwrite each other.
- **Metrics.** I'd add `prom-client` counters for `nps_evaluations_total{decision,reason}`, a histogram for evaluation latency, and a counter for `nps_preference_updates_total`. The log events listed above are already shaped for this.
- **Schema migrations tool.** Hand-rolled migration runner is fine for a take-home; for production I'd reach for `node-pg-migrate` or `drizzle-kit` so we get down-migrations and a proper migrations table format.
- **Auth + multi-tenancy.** No auth in scope here; the real service needs at least service-to-service auth and a tenant id on every row.
- **Bulk evaluate.** A `POST /evaluate:batch` endpoint so the notification dispatcher can ask about N (user, channel) pairs in one round-trip.
- **Contract tests.** Lock the API shape with a generated OpenAPI doc + a contract test against consumer expectations.
