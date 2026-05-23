export const NOTIFICATION_TYPES = [
  'transactional_email',
  'marketing_email',
  'transactional_push',
  'marketing_push',
  'transactional_sms',
  'marketing_sms',
  'account_alert',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const CHANNELS = ['email', 'sms', 'push', 'messenger'] as const;
export type Channel = (typeof CHANNELS)[number];

export const REGIONS = ['EU', 'US', 'APAC', 'LATAM', 'OTHER'] as const;
export type Region = (typeof REGIONS)[number];

export function isNotificationType(v: unknown): v is NotificationType {
  return typeof v === 'string' && (NOTIFICATION_TYPES as readonly string[]).includes(v);
}

export function isChannel(v: unknown): v is Channel {
  return typeof v === 'string' && (CHANNELS as readonly string[]).includes(v);
}

export function isRegion(v: unknown): v is Region {
  return typeof v === 'string' && (REGIONS as readonly string[]).includes(v);
}

export type ChannelPreference = {
  enabled: boolean;
};

export type PreferencesByType = Partial<
  Record<NotificationType, Partial<Record<Channel, ChannelPreference>>>
>;

export type QuietHours = {
  start: string;
  end: string;
  timezone: string;
};

export type UserPreferences = {
  userId: string;
  preferences: PreferencesByType;
  quietHours: QuietHours | null;
  updatedAt: Date;
};

export type GlobalPolicy = {
  id: string;
  notificationType: NotificationType | null;
  channel: Channel | null;
  region: Region | null;
  action: 'deny';
  description: string;
};

export type EvaluationInput = {
  userId: string;
  notificationType: NotificationType;
  channel: Channel;
  region: Region;
  datetime: Date;
};

export type EvaluationDecision = 'allow' | 'deny';

export type EvaluationReason =
  | 'allowed_by_user_preference'
  | 'allowed_by_default'
  | 'denied_by_user_preference'
  | 'denied_by_default'
  | 'blocked_by_global_policy'
  | 'blocked_by_quiet_hours';

export type EvaluationResult = {
  decision: EvaluationDecision;
  reason: EvaluationReason;
  details?: Record<string, unknown>;
};
