import { expect, it } from "vitest";
import { issueField, initialEditor } from "../src/features/booking/local-order";
import { bookingIssues } from "../src/domain/booking/booking-validation";
it("sends incomplete contacts and parcels to the matching editor", () => {
  const draft = { service: "local", deliveryInstructions: "x".repeat(4001) };
  expect(bookingIssues("local", draft).map(issueField)).toEqual([
    "route",
    "cargo",
    "sender",
    "receiver",
    "route",
    "schedule",
    "instructions",
  ]);
});
it("only resumes recognised editors, never a submission", () => {
  expect(initialEditor("cargo")).toBe("cargo");
  expect(initialEditor("receiver")).toBe("receiver");
  expect(initialEditor("submit")).toBeUndefined();
});
