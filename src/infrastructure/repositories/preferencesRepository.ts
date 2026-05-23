import type { Pool } from 'pg';
import type {
  PreferencesByType,
  QuietHours,
  UserPreferences,
} from '../../domain/types';

export interface PreferencesRepository {
  findByUserId(userId: string): Promise<UserPreferences | null>;
  upsert(
    userId: string,
    preferences: PreferencesByType,
    quietHours: QuietHours | null,
  ): Promise<UserPreferences>;
}

export class PgPreferencesRepository implements PreferencesRepository {
  constructor(private readonly pool: Pool) {}

  async findByUserId(userId: string): Promise<UserPreferences | null> {
    const { rows } = await this.pool.query(
      `SELECT user_id, preferences, quiet_hours, updated_at
       FROM user_preferences WHERE user_id = $1`,
      [userId],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      userId: row.user_id,
      preferences: row.preferences as PreferencesByType,
      quietHours: (row.quiet_hours as QuietHours | null) ?? null,
      updatedAt: row.updated_at as Date,
    };
  }

  async upsert(
    userId: string,
    preferences: PreferencesByType,
    quietHours: QuietHours | null,
  ): Promise<UserPreferences> {
    const { rows } = await this.pool.query(
      `INSERT INTO user_preferences (user_id, preferences, quiet_hours, updated_at)
       VALUES ($1, $2::jsonb, $3::jsonb, NOW())
       ON CONFLICT (user_id) DO UPDATE
         SET preferences = EXCLUDED.preferences,
             quiet_hours = EXCLUDED.quiet_hours,
             updated_at  = NOW()
       RETURNING user_id, preferences, quiet_hours, updated_at`,
      [userId, JSON.stringify(preferences), quietHours ? JSON.stringify(quietHours) : null],
    );
    const row = rows[0]!;
    return {
      userId: row.user_id,
      preferences: row.preferences as PreferencesByType,
      quietHours: (row.quiet_hours as QuietHours | null) ?? null,
      updatedAt: row.updated_at as Date,
    };
  }
}

export class InMemoryPreferencesRepository implements PreferencesRepository {
  private readonly store = new Map<string, UserPreferences>();

  async findByUserId(userId: string): Promise<UserPreferences | null> {
    return this.store.get(userId) ?? null;
  }

  async upsert(
    userId: string,
    preferences: PreferencesByType,
    quietHours: QuietHours | null,
  ): Promise<UserPreferences> {
    const record: UserPreferences = {
      userId,
      preferences,
      quietHours,
      updatedAt: new Date(),
    };
    this.store.set(userId, record);
    return record;
  }

  clear(): void {
    this.store.clear();
  }
}
