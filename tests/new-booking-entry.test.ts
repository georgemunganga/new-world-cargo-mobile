import { it, expect, vi } from "vitest";
import { newBookingEntry } from "@/src/features/booking/new-booking-entry";
const run = (state: string, clear = true) => {
  const repo = {
    pendingSubmissions: vi.fn().mockResolvedValue(["local"]),
    checkSubmission: vi
      .fn()
      .mockResolvedValue({
        state,
        result: { id: "booking-4", service: "local" },
      }),
    acknowledgeSubmission: vi.fn().mockResolvedValue(clear),
  };
  return { repo, entry: newBookingEntry(repo, "1", "local", () => true) };
};
it("clears only a verified previous receipt before fresh entry", async () => {
  const { repo, entry } = run("received");
  expect(await entry).toBe("confirmed");
  expect(repo.acknowledgeSubmission).toHaveBeenCalledWith(
    expect.objectContaining({ customerId: "1", service: "local" }),
    "booking-4",
  );
  expect(await run("received", false).entry).toBe("recover");
});
it.each(["unknown", "draft", "deleted", "legacy"])(
  "keeps %s attempts separate",
  async (state) => {
    const { repo, entry } = run(state);
    expect(await entry).toBe("recover");
    expect(repo.acknowledgeSubmission).not.toHaveBeenCalled();
  },
);
it("never restores old fields for fresh entry", async () => {
  expect(await newBookingEntry({}, "1", "local", () => true)).toBe("fresh");
  expect(await newBookingEntry({}, "1", "local", () => false)).toBe("stop");
});
