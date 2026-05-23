import { describe, it, expect } from 'vitest';
import { evaluate } from '../../src/domain/evaluator';
import type {
  EvaluationInput,
  GlobalPolicy,
  UserPreferences,
} from '../../src/domain/types';

const baseInput: EvaluationInput = {
  userId: 'u1',
  notificationType: 'marketing_email',
  channel: 'email',
  region: 'EU',
  datetime: new Date('2026-05-21T12:00:00Z'),
};

describe('evaluator', () => {
  it('denies marketing_email for a fresh user via defaults', () => {
    const res = evaluate({ input: baseInput, user: null, policies: [] });
    expect(res.decision).toBe('deny');
    expect(res.reason).toBe('denied_by_default');
  });

  it('allows transactional_email for a fresh user via defaults', () => {
    const res = evaluate({
      input: { ...baseInput, notificationType: 'transactional_email' },
      user: null,
      policies: [],
    });
    expect(res.decision).toBe('allow');
    expect(res.reason).toBe('allowed_by_default');
  });

  it('respects user override that enables marketing_email', () => {
    const user: UserPreferences = {
      userId: 'u1',
      preferences: { marketing_email: { email: { enabled: true } } },
      quietHours: null,
      updatedAt: new Date(),
    };
    const res = evaluate({ input: baseInput, user, policies: [] });
    expect(res.decision).toBe('allow');
    expect(res.reason).toBe('allowed_by_user_preference');
  });

  it('global policy takes precedence over user preference', () => {
    const user: UserPreferences = {
      userId: 'u1',
      preferences: { marketing_sms: { sms: { enabled: true } } },
      quietHours: null,
      updatedAt: new Date(),
    };
    const policies: GlobalPolicy[] = [
      {
        id: 'eu-marketing-sms',
        notificationType: 'marketing_sms',
        channel: null,
        region: 'EU',
        action: 'deny',
        description: 'EU bans marketing SMS',
      },
    ];
    const res = evaluate({
      input: {
        ...baseInput,
        notificationType: 'marketing_sms',
        channel: 'sms',
      },
      user,
      policies,
    });
    expect(res.decision).toBe('deny');
    expect(res.reason).toBe('blocked_by_global_policy');
  });

  it('quiet hours block marketing push but not transactional push', () => {
    const user: UserPreferences = {
      userId: 'u1',
      preferences: {
        marketing_push: { push: { enabled: true } },
        transactional_push: { push: { enabled: true } },
      },
      quietHours: { start: '22:00', end: '08:00', timezone: 'Europe/Berlin' },
      updatedAt: new Date(),
    };
    const at = new Date('2026-05-21T23:30:00Z');

    const marketing = evaluate({
      input: {
        ...baseInput,
        notificationType: 'marketing_push',
        channel: 'push',
        datetime: at,
      },
      user,
      policies: [],
    });
    expect(marketing.decision).toBe('deny');
    expect(marketing.reason).toBe('blocked_by_quiet_hours');

    const transactional = evaluate({
      input: {
        ...baseInput,
        notificationType: 'transactional_push',
        channel: 'push',
        datetime: at,
      },
      user,
      policies: [],
    });
    expect(transactional.decision).toBe('allow');
  });
});
