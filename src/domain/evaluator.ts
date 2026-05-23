import { DEFAULT_PREFERENCES, isTransactional } from './defaults';
import { isWithinQuietHours } from './quietHours';
import type {
  EvaluationInput,
  EvaluationResult,
  GlobalPolicy,
  UserPreferences,
} from './types';

export type EvaluationContext = {
  input: EvaluationInput;
  user: UserPreferences | null;
  policies: GlobalPolicy[];
};

export function evaluate(ctx: EvaluationContext): EvaluationResult {
  const { input, user, policies } = ctx;

  const matchingPolicy = policies.find(
    (p) =>
      (p.notificationType === null || p.notificationType === input.notificationType) &&
      (p.channel === null || p.channel === input.channel) &&
      (p.region === null || p.region === input.region),
  );
  if (matchingPolicy) {
    return {
      decision: 'deny',
      reason: 'blocked_by_global_policy',
      details: { policyId: matchingPolicy.id, description: matchingPolicy.description },
    };
  }

  const userChannelPref = user?.preferences?.[input.notificationType]?.[input.channel];
  const defaultChannelPref = DEFAULT_PREFERENCES[input.notificationType]?.[input.channel];

  const effectiveEnabled =
    userChannelPref?.enabled ?? defaultChannelPref?.enabled ?? false;
  const source: 'user' | 'default' = userChannelPref ? 'user' : 'default';

  if (!effectiveEnabled) {
    return {
      decision: 'deny',
      reason: source === 'user' ? 'denied_by_user_preference' : 'denied_by_default',
    };
  }

  if (user?.quietHours && !isTransactional(input.notificationType)) {
    if (isWithinQuietHours(user.quietHours, input.datetime)) {
      return {
        decision: 'deny',
        reason: 'blocked_by_quiet_hours',
        details: {
          quietHours: user.quietHours,
        },
      };
    }
  }

  return {
    decision: 'allow',
    reason: source === 'user' ? 'allowed_by_user_preference' : 'allowed_by_default',
  };
}
