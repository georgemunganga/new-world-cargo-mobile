import { expect, it, vi } from "vitest";
import {
  pendingBookings,
  requestedToday,
} from "@/src/infrastructure/laravel/pending-bookings";
vi.mock("@/src/infrastructure/api/client", () => ({ apiClient: {} }));
it("separates pending requests from confirmed and declined bookings", () => {
  const booking = { bookingId: "5", reference: "NWC5", packageName: "Parcel" };
  expect(
    pendingBookings(
      ["booking_confirmed", "cancelled", "pending"].map((status) => ({
        ...booking,
        status,
        customerId: "private",
      })),
    ),
  ).toEqual([booking]);
  expect(pendingBookings([])).toEqual([]);
  expect(() =>
    pendingBookings([{ ...booking, status: "pending", bookingId: "../" }]),
  ).toThrow();
});

it("keeps older requests searchable without resurfacing them as new", () => {
  const now = new Date(2027, 0, 2, 0, 2);
  const old = new Date(2027, 0, 1, 23, 59).toISOString();
  const rows = pendingBookings([
    {
      bookingId: "1",
      service: "local",
      status: "pending",
      reference: "A",
      packageName: "Test",
      events: [{ occurredAt: old }],
      updatedAt: now.toISOString(),
    },
  ]);
  expect(rows).toHaveLength(1);
  expect(requestedToday(rows[0].submittedAt, now)).toBe(false);
  expect(requestedToday(now.toISOString(), now)).toBe(true);
  expect(requestedToday(undefined, now)).toBe(false);
});
