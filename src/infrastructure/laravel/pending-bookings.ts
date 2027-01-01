import { apiClient } from "@/src/infrastructure/api/client";
type Booking = {
  service?: string;
  updatedAt?: string;
  events?: { occurredAt?: string }[];
  bookingId: string;
  reference: string;
  packageName: string;
  status: string;
};
export function pendingBookings(items: Booking[]) {
  if (!Array.isArray(items)) throw new Error("Invalid booking page");
  return items
    .filter((item) => item.status === "pending")
    .map(
      ({ bookingId, reference, packageName, service, events, updatedAt }) => {
        if (
          !/^[1-9]\d*$/.test(bookingId) ||
          typeof reference !== "string" ||
          typeof packageName !== "string"
        )
          throw new Error("Invalid booking");
        const submittedAt = events?.[0]?.occurredAt || updatedAt;
        return {
          bookingId,
          reference,
          packageName,
          ...(submittedAt ? { submittedAt } : {}),
          ...(service === "local" ? { local: true } : {}),
        };
      },
    );
}
export const bookingReviewQuery = {
  queryKey: ["bookings", "recent-review"],
  staleTime: 30000,
  queryFn: async () => {
    const response = await apiClient.get<{ data: Booking[] }>(
      "/api/v1/bookings?per_page=50",
    );
    return pendingBookings(response.data);
  },
};

// Home uses the device's calendar day. History retains all returned requests.
export function requestedToday(timestamp?: string, now = new Date()) {
  return (
    !!timestamp && new Date(timestamp).toDateString() === now.toDateString()
  );
}
