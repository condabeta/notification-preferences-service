import type { GlobalPolicy } from '../domain/types';
import type { PolicyRepository } from '../infrastructure/repositories/policyRepository';
import type { Logger } from '../infrastructure/logging/logger';

export class PolicyService {
  constructor(
    private readonly repo: PolicyRepository,
    private readonly logger: Logger,
  ) {}

  async list(): Promise<GlobalPolicy[]> {
    return this.repo.list();
  }

  async upsert(policy: GlobalPolicy): Promise<GlobalPolicy> {
    const saved = await this.repo.upsert(policy);
    this.logger.info(
      { event: 'policy_upserted', policyId: policy.id },
      'global policy upserted',
    );
    return saved;
  }
}
