import { isInLocalCity, type LocalCity } from "@/lib/maps/local-city";
import type { Address } from "@/types/cargo";
import type { AddressBookItem } from "@/lib/domain/address-book";
import type { RouteSearchScope } from "@/lib/route-autocomplete";
import { savedPlaceToAddress } from "@/lib/account-directory-booking";

export const fallbackLocalDeliveryCity: LocalCity = {
  city: "Lusaka",
  latitude: -15.3875,
  longitude: 28.3228,
};

function normalizedCity(value?: string) {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^city of\s+/, "")
    .replace(/\s+(district|city|municipality)$/, "")
    .replace(/\s+/g, " ");
}

/**
 * Local addresses with coordinates must pass the existing city/geographic
 * guard. If location services are unavailable, a city-matched typed address
 * can still be entered; the fallback city is deliberately Lusaka only.
 */
export function isWithinLocalDeliveryCity(
  address: Address | undefined,
  city: LocalCity | undefined,
) {
  if (!address || !city) return false;
  const hasLatitude = Number.isFinite(address.latitude);
  const hasLongitude = Number.isFinite(address.longitude);
  if (hasLatitude || hasLongitude)
    return hasLatitude && hasLongitude && isInLocalCity(address, city);
  const expected = [
    normalizedCity(city.city),
    normalizedCity(city.cityDistrict),
  ].filter(Boolean);
  const actual = [
    normalizedCity(address.city),
    normalizedCity(address.cityDistrict),
  ].filter(Boolean);
  return actual.some((name) => expected.includes(name));
}

export function savedPlaceAddressForLocalDelivery(
  place: AddressBookItem,
  city: LocalCity,
): Address | undefined {
  const hasCoordinates =
    Number.isFinite(place.latitude) && Number.isFinite(place.longitude);
  const detailParts = place.detail
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const explicitCity =
    place.city?.trim() ||
    (detailParts.length > 1 ? detailParts.at(-1) : undefined);
  const address = savedPlaceToAddress(place);
  if (!hasCoordinates && !explicitCity) return undefined;
  if (explicitCity) address.city = explicitCity;
  return isWithinLocalDeliveryCity(address, city) ? address : undefined;
}

export function routeAddressRestrictionMessage(
  scope: RouteSearchScope,
  target: "from" | "to",
  address: Address,
  localCity?: LocalCity,
) {
  if (scope === "local" && !isWithinLocalDeliveryCity(address, localCity))
    return localCity
      ? `Choose a location within ${localCity.city}. Use City-to-City for another city.`
      : "Choose an address in Lusaka while location services are unavailable.";
  const isZambia =
    address.countryCode?.toUpperCase() === "ZM" ||
    address.country?.trim().toLowerCase() === "zambia";
  if (scope === "intercity" && !isZambia)
    return "Choose an address within Zambia.";
  if (scope === "import" && target === "to" && !isZambia)
    return "Choose a receiving address within Zambia.";
  return undefined;
}

export function typedLocalAddress(
  value: string,
  city: LocalCity,
): Address | undefined {
  const detail = value.trim();
  if (detail.length < 3) return undefined;
  const otherZambianCities = [
    "Kitwe",
    "Ndola",
    "Livingstone",
    "Kabwe",
    "Chipata",
    "Choma",
    "Solwezi",
    "Kasama",
    "Mongu",
    "Mazabuka",
    "Mpika",
    "Luanshya",
    "Mufulira",
  ];
  const normalized = normalizedCity(city.city);
  if (
    !new RegExp(
      `\\b${city.city.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      "i",
    ).test(detail)
  )
    return undefined;
  if (
    otherZambianCities.some(
      (otherCity) =>
        normalizedCity(otherCity) !== normalized &&
        new RegExp(`\\b${otherCity}\\b`, "i").test(detail),
    )
  )
    return undefined;
  return {
    city: city.city,
    area: detail,
    detail,
    label: detail,
  };
}
