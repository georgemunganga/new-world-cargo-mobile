import { expect, it, vi } from "vitest";
import { pendingBookings } from "@/src/infrastructure/laravel/pending-bookings";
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
