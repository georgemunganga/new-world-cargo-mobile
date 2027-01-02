import { monitoredFetch } from "../api/connection-status";
import {
  LUSAKA_CENTRE,
  LOCAL_RADIUS_METRES,
  type LocalCity,
} from "@/src/domain/navigation/local-city";
import type {
  RouteSearchScope,
  RouteSuggestion,
} from "@/src/infrastructure/maps/route-autocomplete";

const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";
const autocompleteUrl = "https://places.googleapis.com/v1/places:autocomplete";

type GooglePrediction = {
  distanceMeters?: number;
  placeId?: string;
  text?: { text?: string };
  structuredFormat?: {
    mainText?: { text?: string };
    secondaryText?: { text?: string };
  };
  types?: string[];
};

type PlaceDetails = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  addressComponents?: {
    longText?: string;
    shortText?: string;
    types?: string[];
  }[];
  types?: string[];
};

function placeKind(types: string[] = []): RouteSuggestion["kind"] {
  if (types.includes("airport")) return "airport";
  if (types.includes("port") || types.includes("marina")) return "port";
  if (types.includes("locality")) return "city";
  return "address";
}

function component(details: PlaceDetails, type: string, short = false) {
  const match = details.addressComponents?.find((item) =>
    item.types?.includes(type),
  );
  return short ? match?.shortText : match?.longText;
}

export function googlePlacesConfigured() {
  return apiKey !== "";
}

export async function autocompleteGooglePlaces(
  scope: RouteSearchScope | "overseas",
  query: string,
  supportedCountryCodes: string[],
  localCity?: LocalCity,
): Promise<RouteSuggestion[]> {
  if (!googlePlacesConfigured() || query.trim().length < 3) return [];
  if (scope === "custom" && supportedCountryCodes.length === 0) return [];

  const body: Record<string, unknown> = {
    input: query.trim(),
    languageCode: "en",
    regionCode: scope === "local" || scope === "intercity" ? "zm" : undefined,
    includedRegionCodes: scope === "overseas" ? undefined : (scope === "local" || scope === "intercity"
      ? ["zm"]
      : supportedCountryCodes
    )
      .slice(0, 15)
      .map((code) => code.toLowerCase()),
  };

  if (scope === "local") {
    if (localCity)
      body.origin = {
        latitude: localCity.latitude,
        longitude: localCity.longitude,
      };
    body.locationRestriction = {
      circle: { center: LUSAKA_CENTRE, radius: LOCAL_RADIUS_METRES },
    };
  }

  const response = await monitoredFetch(autocompleteUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask":
        "suggestions.placePrediction.distanceMeters,suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.types",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok)
    throw new Error("Live location search is temporarily unavailable.");
  const payload = (await response.json()) as {
    suggestions?: { placePrediction?: GooglePrediction }[];
  };

  return (payload.suggestions ?? []).flatMap(({ placePrediction }) => {
    if (!placePrediction?.placeId) return [];
    const label =
      placePrediction.structuredFormat?.mainText?.text ||
      placePrediction.text?.text ||
      "Google Maps place";
    const detail =
      placePrediction.structuredFormat?.secondaryText?.text ||
      placePrediction.text?.text ||
      "Google Maps";
    return [
      {
        id: `google-${placePrediction.placeId}`,
        placeId: placePrediction.placeId,
        distanceMeters: placePrediction.distanceMeters,
        label,
        detail,
        city: label,
        area: label,
        kind: placeKind(placePrediction.types),
      } satisfies RouteSuggestion,
    ];
  });
}

export async function resolveGooglePlace(
  suggestion: RouteSuggestion,
): Promise<RouteSuggestion> {
  if (!suggestion.placeId || !googlePlacesConfigured()) return suggestion;
  const response = await monitoredFetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(suggestion.placeId)}`,
    {
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "id,displayName,formattedAddress,location,addressComponents,types",
      },
    },
  );
  if (!response.ok)
    throw new Error(
      "We could not confirm that map location. Please try again.",
    );
  const details = (await response.json()) as PlaceDetails;
  const city =
    component(details, "locality") ||
    component(details, "administrative_area_level_2") ||
    suggestion.city;
  const country = component(details, "country") || suggestion.country;
  const countryCode =
    component(details, "country", true)?.toUpperCase() ||
    suggestion.countryCode;

  const plusCode=/^[23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{2,}(?=,|\s|$)/i;
  const name=details.displayName?.text?.trim();
  const label=name&&!plusCode.test(name)?name:suggestion.label;
  const formatted=details.formattedAddress||suggestion.detail;
  const detail=plusCode.test(formatted)&&label&&!plusCode.test(label)
    ? [label,...formatted.split(",").slice(1).map(part=>part.trim()).filter(part=>!!part&&part!==label)].join(", ")
    : formatted;
  return {
    ...suggestion,
    label,
    detail,
    city,
    cityDistrict: component(details, "administrative_area_level_2"),
    area:
      component(details, "sublocality") ||
      component(details, "administrative_area_level_1") ||
      city,
    country,
    countryCode,
    latitude: details.location?.latitude,
    longitude: details.location?.longitude,
    kind: placeKind(details.types),
  };
}
