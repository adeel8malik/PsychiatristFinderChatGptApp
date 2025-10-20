import { randomUUID } from "node:crypto";
import { BookingRecord } from "../types.js";

const bookingsByKey = new Map<string, BookingRecord>();

function makeKey(providerId: string, slotIso: string): string {
  return `${providerId}__${slotIso}`;
}

export function isSlotBooked(providerId: string, slotIso: string): boolean {
  return bookingsByKey.has(makeKey(providerId, slotIso));
}

export function createBookingRecord(providerId: string, slotIso: string): BookingRecord {
  const key = makeKey(providerId, slotIso);

  if (bookingsByKey.has(key)) {
    throw new Error("Slot already booked for this provider.");
  }

  const booking: BookingRecord = {
    id: randomUUID(),
    provider_id: providerId,
    slot_iso: slotIso,
    status: "confirmed"
  };

  bookingsByKey.set(key, booking);
  return booking;
}

export function listBookings(): BookingRecord[] {
  return Array.from(bookingsByKey.values());
}
