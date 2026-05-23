import { DEFAULT_PREFERENCES } from '../domain/defaults';
import { validateQuietHours } from '../domain/quietHours';
import type {
  Channel,
  NotificationType,
  PreferencesByType,
  QuietHours,
  UserPreferences,
} from '../domain/types';
import type { PreferencesRepository } from '../infrastructure/repositories/preferencesRepository';
import type { Logger } from '../infrastructure/logging/logger';

export type ChannelUpdate = {
  notificationType: NotificationType;
  channel: Channel;
  enabled: boolean;
};

export type UpdatePreferencesCommand = {
  updates?: ChannelUpdate[];
  quietHours?: QuietHours | null;
};

export class PreferencesService {
  constructor(
    private readonly repo: PreferencesRepository,
    private readonly logger: Logger,
  ) {}

  async getOrInitialize(userId: string): Promise<UserPreferences> {
    const existing = await this.repo.findByUserId(userId);
    if (existing) {
      return materialize(existing);
    }
    return {
      userId,
      preferences: cloneDefaults(),
      quietHours: null,
      updatedAt: new Date(),
    };
  }

  async update(
    userId: string,
    command: UpdatePreferencesCommand,
  ): Promise<UserPreferences> {
    const current = (await this.repo.findByUserId(userId)) ?? {
      userId,
      preferences: cloneDefaults(),
      quietHours: null,
      updatedAt: new Date(),
    };

    const nextPreferences: PreferencesByType = structuredClone(current.preferences);
    for (const update of command.updates ?? []) {
      const byChannel = nextPreferences[update.notificationType] ?? {};
      byChannel[update.channel] = { enabled: update.enabled };
      nextPreferences[update.notificationType] = byChannel;
    }

    let nextQuietHours: QuietHours | null = current.quietHours;
    if (command.quietHours !== undefined) {
      if (command.quietHours === null) {
        nextQuietHours = null;
      } else {
        validateQuietHours(command.quietHours);
        nextQuietHours = command.quietHours;
      }
    }

    const saved = await this.repo.upsert(userId, nextPreferences, nextQuietHours);

    this.logger.info(
      {
        event: 'preferences_updated',
        userId,
        updateCount: command.updates?.length ?? 0,
        quietHoursChanged: command.quietHours !== undefined,
      },
      'user preferences updated',
    );

    return saved;
  }
}

function cloneDefaults(): PreferencesByType {
  return structuredClone(DEFAULT_PREFERENCES);
}

function materialize(user: UserPreferences): UserPreferences {
  const merged: PreferencesByType = structuredClone(DEFAULT_PREFERENCES);
  for (const [type, channels] of Object.entries(user.preferences)) {
    if (!channels) continue;
    const typeKey = type as NotificationType;
    merged[typeKey] = { ...(merged[typeKey] ?? {}), ...channels };
  }
  return { ...user, preferences: merged };
}
