import { bookingIssues, bookingRouteReady, validBookingContact } from "./booking-validation";
import type { BookingStep, LocalDeliveryDraft } from "@/src/domain/cargo";

export const bookingSteps: BookingStep[] = ["route", "parcel", "contacts", "review"];

export function nextBookingStep(step: BookingStep): BookingStep | null {
  const index = bookingSteps.indexOf(step);
  return bookingSteps[index + 1] ?? null;
}

export function isRouteReady(draft: LocalDeliveryDraft) {
  return bookingRouteReady("local",draft);
}

export function isContactsReady(draft: LocalDeliveryDraft) {
  return validBookingContact(draft.sender) && validBookingContact(draft.receiver);
}

export function isLocalDeliveryReadyToReview(draft: LocalDeliveryDraft) {
  return bookingIssues("local", draft).length === 0;
}
