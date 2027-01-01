import { apiClient } from "@/src/infrastructure/api/client";
type Booking = {
  service?:string;
  bookingId: string;
  reference: string;
  packageName: string;
  status: string;
};
export function pendingBookings(items: Booking[]) {
  if (!Array.isArray(items)) throw new Error("Invalid booking page");
  return items
    .filter((item) => item.status === "pending")
    .map(({ bookingId, reference, packageName, service }) => {
      if (
        !/^[1-9]\d*$/.test(bookingId) ||
        typeof reference !== "string" ||
        typeof packageName !== "string"
      )
        throw new Error("Invalid booking");
      return { bookingId, reference, packageName, ...(service==="local"?{local:true}:{}) };
    });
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
