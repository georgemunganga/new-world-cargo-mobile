import { describe, expect, it } from "vitest";
import {
  waitingStatus,
  showPickupScan,
  cancellationOption,
} from "../src/features/booking/local-waiting-status";

describe("delivery waiting", () => {
  it("never assumes dispatch from a pending request", () => {
    expect(waitingStatus().title).toBe("Delivery requested");
    expect(
      waitingStatus({ status: "pending", statusLabel: "Pending" }).title,
    ).toBe("Delivery requested");
    expect(
      waitingStatus({ status: "pending", statusLabel: "Driver assigned" })
        .title,
    ).toBe("Driver assigned");
  });
  it("prefers terminal status over stale labels", () => {
    for (const status of ["delivered", "failed", "cancelled"] as const) {
      const result = waitingStatus({ status, statusLabel: "Driver assigned" });
      expect(result.terminal).toBe(true);
      expect(result.title).not.toBe("Driver assigned");
    }
  });
});

it("animates an immediate request without inventing an assignment or a search", () => {
  const pending = { status: "pending", statusLabel: "Requested" } as const;
  expect(showPickupScan(pending, undefined, false)).toBe(true);
  expect(showPickupScan(pending, undefined, true)).toBe(false);
  expect(showPickupScan(pending, true, true)).toBe(true);
  expect(showPickupScan(pending, false, false)).toBe(false);
  expect(
    showPickupScan(
      { ...pending, statusLabel: "Driver assigned" },
      undefined,
      false,
    ),
  ).toBe(false);
  expect(showPickupScan({ status: "delivered" }, true, false)).toBe(false);
  expect(showPickupScan(undefined, undefined, false)).toBe(false);
});

it("keeps cancellation options visible for older booking responses without granting cancellation", () => {
  const booking = { service: "local", status: "pending", revision: 1 } as const;
  expect(cancellationOption(booking, false, 0)).toBe("support");
  expect(
    cancellationOption({ ...booking, allowedActions: ["cancel"] }, false, 0),
  ).toBe("cancel");
  expect(
    cancellationOption({ ...booking, allowedActions: ["cancel"] }, true, 0),
  ).toBe("offline");
  expect(cancellationOption(booking, false, 1)).toBeNull();
  expect(
    cancellationOption({ ...booking, status: "cancelled" }, false, 0),
  ).toBeNull();
});
