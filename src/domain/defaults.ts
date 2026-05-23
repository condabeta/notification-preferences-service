import type { PreferencesByType } from './types';

export const DEFAULT_PREFERENCES: PreferencesByType = {
  transactional_email: { email: { enabled: true } },
  marketing_email: { email: { enabled: false } },
  transactional_push: { push: { enabled: true } },
  marketing_push: { push: { enabled: false } },
  transactional_sms: { sms: { enabled: true } },
  marketing_sms: { sms: { enabled: false } },
  account_alert: {
    email: { enabled: true },
    push: { enabled: true },
    sms: { enabled: true },
  },
};

export function isTransactional(type: string): boolean {
  return type.startsWith('transactional_') || type === 'account_alert';
}
