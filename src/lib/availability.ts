import { Slot } from "../types.js";
import { generateSlots, GenerateSlotsOptions } from "./slots.js";
import { isSlotBooked } from "./bookingStore.js";

export function getAvailableSlots(
  providerId: string,
  options: GenerateSlotsOptions = {}
): Slot[] {
  const slots = generateSlots(options);
  return slots.filter((slot) => !isSlotBooked(providerId, slot.iso));
}
