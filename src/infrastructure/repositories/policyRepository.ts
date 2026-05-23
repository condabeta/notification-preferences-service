import type { Pool } from 'pg';
import type { GlobalPolicy } from '../../domain/types';

export interface PolicyRepository {
  list(): Promise<GlobalPolicy[]>;
  upsert(policy: GlobalPolicy): Promise<GlobalPolicy>;
  clear(): Promise<void>;
}

export class PgPolicyRepository implements PolicyRepository {
  constructor(private readonly pool: Pool) {}

  async list(): Promise<GlobalPolicy[]> {
    const { rows } = await this.pool.query(
      `SELECT id, notification_type, channel, region, action, description
       FROM global_policies`,
    );
    return rows.map((r) => ({
      id: r.id,
      notificationType: r.notification_type,
      channel: r.channel,
      region: r.region,
      action: r.action,
      description: r.description,
    }));
  }

  async upsert(policy: GlobalPolicy): Promise<GlobalPolicy> {
    await this.pool.query(
      `INSERT INTO global_policies (id, notification_type, channel, region, action, description)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE
         SET notification_type = EXCLUDED.notification_type,
             channel           = EXCLUDED.channel,
             region            = EXCLUDED.region,
             action            = EXCLUDED.action,
             description       = EXCLUDED.description`,
      [
        policy.id,
        policy.notificationType,
        policy.channel,
        policy.region,
        policy.action,
        policy.description,
      ],
    );
    return policy;
  }

  async clear(): Promise<void> {
    await this.pool.query('DELETE FROM global_policies');
  }
}

export class InMemoryPolicyRepository implements PolicyRepository {
  private readonly policies = new Map<string, GlobalPolicy>();

  async list(): Promise<GlobalPolicy[]> {
    return Array.from(this.policies.values());
  }

  async upsert(policy: GlobalPolicy): Promise<GlobalPolicy> {
    this.policies.set(policy.id, policy);
    return policy;
  }

  async clear(): Promise<void> {
    this.policies.clear();
  }
}
