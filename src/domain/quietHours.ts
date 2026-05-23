import { DateTime } from 'luxon';
import type { QuietHours } from './types';

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function validateQuietHours(qh: QuietHours): void {
  if (!HHMM.test(qh.start)) {
    throw new Error(`Invalid quiet hours start: ${qh.start} (expected HH:mm)`);
  }
  if (!HHMM.test(qh.end)) {
    throw new Error(`Invalid quiet hours end: ${qh.end} (expected HH:mm)`);
  }
  if (!DateTime.now().setZone(qh.timezone).isValid) {
    throw new Error(`Invalid IANA timezone: ${qh.timezone}`);
  }
  if (qh.start === qh.end) {
    throw new Error(`Quiet hours start and end must differ`);
  }
}

export function isWithinQuietHours(qh: QuietHours, at: Date): boolean {
  const local = DateTime.fromJSDate(at, { zone: 'utc' }).setZone(qh.timezone);
  if (!local.isValid) {
    throw new Error(`Cannot convert datetime to timezone ${qh.timezone}`);
  }
  const minutes = local.hour * 60 + local.minute;
  const startMin = toMinutes(qh.start);
  const endMin = toMinutes(qh.end);

  if (startMin < endMin) {
    return minutes >= startMin && minutes < endMin;
  }
  return minutes >= startMin || minutes < endMin;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  return h * 60 + m;
}
