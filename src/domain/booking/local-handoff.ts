import type { IntercityBookingDraft, LocalDeliveryDraft } from "../cargo";
import { localIntercityStops } from "./booking-validation";

export function localHandoff(
  draft: IntercityBookingDraft,
): Partial<LocalDeliveryDraft> | undefined {
  const stops = localIntercityStops(draft);
  if (!stops) return;
  // Branch coordinates can be provincial centroids, unsuitable for courier dispatch.
  return {
    pickup: stops.pickup.branchId ? undefined : stops.pickup,
    destination: stops.destination.branchId ? undefined : stops.destination,
    parcelCategory: draft.cargoCategory,
    parcelDescription: draft.cargoDescription,
    quantity: draft.quantity ?? 1,
    cargoItems: draft.cargoItems,
    cargoDescription: draft.cargoDescription,
    cargoPhotos: draft.cargoPhotos,
    supportingDocument: draft.supportingDocument,
    sender: draft.sender,
    receiver: draft.receiver,
  };
}
