import { bookingIssues, completeBookingAddress } from "./booking-validation";
import type {
  Address,
  ImportBookingDraft,
  IntercityBookingDraft,
} from "@/src/domain/cargo";

export const importSteps = [
  { id: "route", label: "Route & method" },
  { id: "cargo", label: "Cargo" },
  { id: "consignee", label: "Receiver" },
  { id: "review", label: "Review" },
];

export function isImportReady(draft: ImportBookingDraft) {
  return bookingIssues("import",draft).length === 0;
}

export const intercitySteps = [
  { id: "route", label: "Route" },
  { id: "cargo", label: "Cargo" },
  { id: "contacts", label: "Contacts" },
  { id: "fulfilment", label: "Collection" },
  { id: "review", label: "Review" },
];

export function isIntercityReady(draft: IntercityBookingDraft) {
  return bookingIssues("intercity",draft).length === 0;
}

export function isRouteComplete(pickup?: Address, destination?: Address) {
  return completeBookingAddress(pickup) && completeBookingAddress(destination);
}
