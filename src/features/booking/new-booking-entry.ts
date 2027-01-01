import type { BookingService } from "@/src/domain/booking";
import type { BookingRepository } from "@/src/infrastructure/repositories/types";

// A confirmed receipt belongs in Shipments. Never clear an outstanding attempt
// based on a cached status, or attempt a second submission here.
export async function newBookingEntry(
  repo: Pick<
    BookingRepository,
    "pendingSubmissions" | "checkSubmission" | "acknowledgeSubmission"
  >,
  customerId: string,
  service: BookingService,
  isActive: () => boolean,
) {
  const input = { customerId, service, isActive };
  const pending = await repo.pendingSubmissions?.(customerId, isActive);
  if (!isActive()) return "stop";
  if (!pending?.includes(service)) return "fresh";
  const prior = await repo.checkSubmission?.(input);
  if (!isActive()) return "stop";
  if (prior?.state === "none") return "fresh";
  if (prior?.state !== "received" || prior.result.service !== service)
    return "recover";
  const cleared = await repo.acknowledgeSubmission?.(input, prior.result.id);
  if (!isActive()) return "stop";
  return cleared ? "confirmed" : "recover";
}
