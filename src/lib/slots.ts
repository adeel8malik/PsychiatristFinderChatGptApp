import { DateTime } from "luxon";
import { Slot } from "../types.js";

export interface GenerateSlotsOptions {
  tz?: string;
  daysAhead?: number;
}

const DEFAULT_TIMES = [10, 14, 18];
const DEFAULT_TZ = "America/Los_Angeles";
const MAX_DAYS = 30;

export function generateSlots(options: GenerateSlotsOptions = {}): Slot[] {
  const zone = options.tz || DEFAULT_TZ;
  const daysAhead = Math.max(1, Math.min(options.daysAhead ?? 7, MAX_DAYS));
  const startOfDay = DateTime.now().setZone(zone).startOf("day");
  const slots: Slot[] = [];

  for (let day = 0; day < daysAhead; day += 1) {
    const dayBase = startOfDay.plus({ days: day });

    for (const hour of DEFAULT_TIMES) {
      const meeting = dayBase.set({ hour, minute: 0, second: 0, millisecond: 0 });

      // Skip invalid datetimes to avoid producing malformed slots
      if (!meeting.isValid) {
        continue;
      }

      // Ensure ISO string is always present (Luxon types allow null)
      const isoString = meeting.toUTC().toISO({ suppressMilliseconds: true });
      if (!isoString) {
        continue;
      }

      const zoneLabel = zone === DEFAULT_TZ ? "PT" : meeting.offsetNameShort || zone;
      const label = `${meeting.toFormat("EEE, MMM d — h:mm a")} ${zoneLabel}`;

      slots.push({
        iso: isoString,
        label
      });
    }
  }

  return slots;
}
