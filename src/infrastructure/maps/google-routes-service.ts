import { monitoredFetch } from "../api/connection-status";
const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";

export type MapCoordinate = { latitude: number; longitude: number };

export async function computeGoogleRoadRoute(
  origin: MapCoordinate,
  destination: MapCoordinate,
  stops?: MapCoordinate[],
): Promise<MapCoordinate[]> {
  return (await googleRoadPreview(origin, destination, undefined, stops)).coordinates;
}

export async function googleRoadPreview(
  origin: MapCoordinate,
  destination: MapCoordinate,
  signal?: AbortSignal,
  stops?: MapCoordinate[],
) {
  if (!apiKey) throw new Error("Road route unavailable");
  const response = await monitoredFetch(
    "https://routes.googleapis.com/directions/v2:computeRoutes",
    {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "routes.distanceMeters,routes.duration,routes.polyline.geoJsonLinestring",
      },
      body: JSON.stringify({
        origin: {
          location: {
            latLng: { latitude: origin.latitude, longitude: origin.longitude },
          },
        },
        destination: {
          location: {
            latLng: {
              latitude: destination.latitude,
              longitude: destination.longitude,
            },
          },
        },
        ...(stops?.length ? {intermediates: stops.map(({latitude,longitude})=>({location:{latLng:{latitude,longitude}}}))} : {}),
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        polylineQuality: "OVERVIEW",
        polylineEncoding: "GEO_JSON_LINESTRING",
        languageCode: "en-US",
        units: "METRIC",
      }),
    },
  );
  if (!response.ok) throw new Error("Road route unavailable");
  const payload = (await response.json()) as {
    routes?: {
      duration?: string;
      distanceMeters?: number;
      polyline?: { geoJsonLinestring?: { coordinates?: number[][] } };
    }[];
  };
  const coordinates =
    payload.routes?.[0]?.polyline?.geoJsonLinestring?.coordinates ?? [];
  const route = coordinates.flatMap((coordinate) => {
    const [longitude, latitude] = coordinate;
    return Number.isFinite(latitude) && Number.isFinite(longitude)
      ? [{ latitude, longitude }]
      : [];
  });
  if (route.length < 2) throw new Error("Road route unavailable");
  const first = payload.routes?.[0];
  const seconds = Number(first?.duration?.match(/^(\d+(?:\.\d+)?)s$/)?.[1]);
  return {
    coordinates: route,
    minutes:
      Number.isFinite(seconds) && seconds > 0
        ? Math.ceil(seconds / 60)
        : undefined,
  };
}
