import { evaluate } from '../domain/evaluator';
import type { EvaluationInput, EvaluationResult } from '../domain/types';
import type { PolicyRepository } from '../infrastructure/repositories/policyRepository';
import type { PreferencesRepository } from '../infrastructure/repositories/preferencesRepository';
import type { Logger } from '../infrastructure/logging/logger';

export class EvaluationService {
  constructor(
    private readonly preferences: PreferencesRepository,
    private readonly policies: PolicyRepository,
    private readonly logger: Logger,
  ) {}

  async evaluate(input: EvaluationInput): Promise<EvaluationResult> {
    const [user, policies] = await Promise.all([
      this.preferences.findByUserId(input.userId),
      this.policies.list(),
    ]);

    const result = evaluate({ input, user, policies });

    this.logger.info(
      {
        event: 'evaluation_decision',
        userId: input.userId,
        notificationType: input.notificationType,
        channel: input.channel,
        region: input.region,
        datetime: input.datetime.toISOString(),
        decision: result.decision,
        reason: result.reason,
      },
      'evaluation decision emitted',
    );

    return result;
  }
}
