import { z } from 'zod';
import { CHANNELS, NOTIFICATION_TYPES, REGIONS } from '../domain/types';

export const notificationTypeSchema = z.enum(NOTIFICATION_TYPES);
export const channelSchema = z.enum(CHANNELS);
export const regionSchema = z.enum(REGIONS);

export const quietHoursSchema = z
  .object({
    start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    timezone: z.string().min(1),
  })
  .nullable();

export const channelUpdateSchema = z.object({
  notificationType: notificationTypeSchema,
  channel: channelSchema,
  enabled: z.boolean(),
});

export const updatePreferencesSchema = z
  .object({
    updates: z.array(channelUpdateSchema).optional(),
    quietHours: quietHoursSchema.optional(),
  })
  .refine(
    (v) => (v.updates && v.updates.length > 0) || v.quietHours !== undefined,
    { message: 'Provide at least one of updates or quietHours' },
  );

export const evaluateSchema = z.object({
  userId: z.string().min(1),
  notificationType: notificationTypeSchema,
  channel: channelSchema,
  region: regionSchema,
  datetime: z
    .string()
    .datetime({ offset: true })
    .transform((s) => new Date(s)),
});

export const policySchema = z.object({
  id: z.string().min(1),
  notificationType: notificationTypeSchema.nullable(),
  channel: channelSchema.nullable(),
  region: regionSchema.nullable(),
  action: z.literal('deny'),
  description: z.string().default(''),
});
