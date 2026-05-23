import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { buildTestApp } from '../helpers/buildTestApp';

describe('Notification Preferences API', () => {
  let ctx: ReturnType<typeof buildTestApp>;
  beforeEach(() => {
    ctx = buildTestApp();
  });

  describe('scenario 1: new user gets defaults', () => {
    it('returns default preferences for a previously unseen user', async () => {
      const res = await request(ctx.app).get('/users/new-user/preferences');
      expect(res.status).toBe(200);
      expect(res.body.userId).toBe('new-user');
      expect(res.body.preferences.transactional_email.email.enabled).toBe(true);
      expect(res.body.preferences.marketing_email.email.enabled).toBe(false);
      expect(res.body.quietHours).toBeNull();
    });
  });

  describe('scenario 2: user changes preferences', () => {
    it('disabling marketing_email is reflected; transactional_email stays allowed', async () => {
      await request(ctx.app)
        .post('/users/u1/preferences')
        .send({
          updates: [
            { notificationType: 'marketing_email', channel: 'email', enabled: false },
          ],
        })
        .expect(200);

      const prefs = await request(ctx.app).get('/users/u1/preferences').expect(200);
      expect(prefs.body.preferences.marketing_email.email.enabled).toBe(false);
      expect(prefs.body.preferences.transactional_email.email.enabled).toBe(true);

      const denyMarketing = await request(ctx.app)
        .post('/evaluate')
        .send({
          userId: 'u1',
          notificationType: 'marketing_email',
          channel: 'email',
          region: 'US',
          datetime: '2026-05-21T12:00:00Z',
        })
        .expect(200);
      expect(denyMarketing.body.decision).toBe('deny');

      const allowTransactional = await request(ctx.app)
        .post('/evaluate')
        .send({
          userId: 'u1',
          notificationType: 'transactional_email',
          channel: 'email',
          region: 'US',
          datetime: '2026-05-21T12:00:00Z',
        })
        .expect(200);
      expect(allowTransactional.body.decision).toBe('allow');
    });
  });

  describe('scenario 3: quiet hours', () => {
    it('blocks marketing push during quiet hours but lets transactional push through', async () => {
      await request(ctx.app)
        .post('/users/u2/preferences')
        .send({
          updates: [
            { notificationType: 'marketing_push', channel: 'push', enabled: true },
          ],
          quietHours: { start: '22:00', end: '08:00', timezone: 'Europe/Berlin' },
        })
        .expect(200);

      const blocked = await request(ctx.app)
        .post('/evaluate')
        .send({
          userId: 'u2',
          notificationType: 'marketing_push',
          channel: 'push',
          region: 'EU',
          datetime: '2026-05-21T23:30:00Z',
        })
        .expect(200);
      expect(blocked.body.decision).toBe('deny');
      expect(blocked.body.reason).toBe('blocked_by_quiet_hours');

      const allowed = await request(ctx.app)
        .post('/evaluate')
        .send({
          userId: 'u2',
          notificationType: 'transactional_push',
          channel: 'push',
          region: 'EU',
          datetime: '2026-05-21T23:30:00Z',
        })
        .expect(200);
      expect(allowed.body.decision).toBe('allow');
    });
  });

  describe('scenario 4: global policies', () => {
    it('denies marketing_sms in EU even when user opted in', async () => {
      await request(ctx.app)
        .post('/policies')
        .send({
          id: 'eu-marketing-sms',
          notificationType: 'marketing_sms',
          channel: null,
          region: 'EU',
          action: 'deny',
          description: 'EU bans marketing SMS',
        })
        .expect(201);

      await request(ctx.app)
        .post('/users/u3/preferences')
        .send({
          updates: [
            { notificationType: 'marketing_sms', channel: 'sms', enabled: true },
          ],
        })
        .expect(200);

      const res = await request(ctx.app)
        .post('/evaluate')
        .send({
          userId: 'u3',
          notificationType: 'marketing_sms',
          channel: 'sms',
          region: 'EU',
          datetime: '2026-05-21T12:00:00Z',
        })
        .expect(200);
      expect(res.body.decision).toBe('deny');
      expect(res.body.reason).toBe('blocked_by_global_policy');

      const us = await request(ctx.app)
        .post('/evaluate')
        .send({
          userId: 'u3',
          notificationType: 'marketing_sms',
          channel: 'sms',
          region: 'US',
          datetime: '2026-05-21T12:00:00Z',
        })
        .expect(200);
      expect(us.body.decision).toBe('allow');
    });
  });

  describe('scenario 5: idempotency', () => {
    it('applying the same update twice yields the same state', async () => {
      const body = {
        updates: [
          { notificationType: 'marketing_email', channel: 'email', enabled: false },
        ],
      };
      const first = await request(ctx.app)
        .post('/users/u4/preferences')
        .send(body)
        .expect(200);
      const second = await request(ctx.app)
        .post('/users/u4/preferences')
        .send(body)
        .expect(200);

      expect(second.body.preferences).toEqual(first.body.preferences);
      expect(second.body.quietHours).toEqual(first.body.quietHours);
    });
  });

  describe('validation', () => {
    it('rejects malformed evaluate payloads with 400', async () => {
      const res = await request(ctx.app)
        .post('/evaluate')
        .send({ userId: 'x', notificationType: 'not_real', channel: 'email', region: 'EU', datetime: '2026-05-21T12:00:00Z' });
      expect(res.status).toBe(400);
    });
  });
});
