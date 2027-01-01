import type { Address } from "@/src/domain/cargo";
import type { AddressBookItem } from "@/src/domain/address-book";

export function savedPlaceToAddress(place: AddressBookItem): Address {
  const detail = place.detail?.trim() || place.area || place.label;
  const [inferredArea = detail, inferredCity = place.detail ? "Lusaka" : ""] =
    detail.split(",").map((part) => part.trim());
  return {
    label: place.label,
    detail: detail === place.label ? detail : `${place.label} · ${detail}`,
    area: place.area || inferredArea,
    city: place.city || inferredCity,
    ...(typeof place.latitude === "number" ? { latitude: place.latitude } : {}),
    ...(typeof place.longitude === "number"
      ? { longitude: place.longitude }
      : {}),
  };
}

export function recipientToBookingContact(recipient: AddressBookItem) {
  const segments = (recipient.detail ?? "")
    .split("·")
    .map((part) => part.trim());
  return { name: recipient.label, phone: segments[segments.length - 1] ?? "" };
}
