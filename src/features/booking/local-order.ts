import type { BookingIssue } from "@/src/domain/booking/booking-validation";
export type OrderField = "sender" | "receiver" | "cargo" | "instructions";
export function issueField(
  issue: BookingIssue,
): OrderField | "route" | "schedule" {
  if (issue.section === "contacts")
    return issue.field === "sender"
      ? "sender"
      : issue.field === "instructions"
        ? "instructions"
        : "receiver";
  if (issue.section === "cargo") return "cargo";
  return issue.section === "schedule" ? "schedule" : "route";
}
export function initialEditor(value?: string): OrderField | undefined {
  if (
    value === "cargo" ||
    value === "sender" ||
    value === "receiver" ||
    value === "instructions"
  )
    return value;
}
