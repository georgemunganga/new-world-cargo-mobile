import { describe, expect, it } from "vitest";
import { waitingStatus } from "../src/features/booking/local-waiting-status";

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
