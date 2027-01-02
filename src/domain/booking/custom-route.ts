import type { Address, CustomRequestDraft, LocalDeliveryDraft } from "../cargo";

export function stopText(point: Address) {
  return [
    ...new Set(
      [point.detail, point.area, point.city]
        .flatMap((v) => v.split(","))
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  ].join(", ");
}

// The portal keeps the structured draft. Operations also needs the ordered route in the booking instructions.
export function customInstructions(draft: CustomRequestDraft) {
  if (!draft.stops?.length) return draft.requestDetail;
  return [
    "Between pickup and final delivery:",
    ...draft.stops.map((point, index) => {
      const pin =
        point.latitude != null && point.longitude != null
          ? " (" + point.latitude + ", " + point.longitude + ")"
          : "";
      return index + 1 + ". " + stopText(point) + pin;
    }),
    draft.requestDetail?.trim(),
  ]
    .filter(Boolean)
    .join("\n");
}

export function localQuoteRequest(d: LocalDeliveryDraft): CustomRequestDraft {
  return {
    service: "custom",
    requestType: "cargo",
    pickup: d.pickup,
    destination: d.destination,
    cargoItems: d.cargoItems,
    cargoDescription: d.cargoDescription ?? d.parcelDescription,
    cargoPhotos: d.cargoPhotos,
    supportingDocument: d.supportingDocument,
    contact: d.sender,
    requestDetail: [
      d.deliveryInstructions,
      d.receiver &&
        ["Original delivery contact", d.receiver.name, d.receiver.phone]
          .filter(Boolean)
          .join(" - "),
      d.handling === "fragile" ? "Fragile" : undefined,
      d.schedule === "scheduled"
        ? d.scheduledAt
        : d.schedule === "later_today"
          ? "Later today"
          : undefined,
      d.vehicle &&
        { scooter: "Bike", small_van: "Small van", cargo_van: "Cargo van" }[
          d.vehicle
        ],
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
