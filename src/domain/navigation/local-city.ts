export type LocalCity = {
  city: string;
  cityDistrict?: string;
  latitude: number;
  longitude: number;
};

// Same WGS84 mean radius and dispatch zone as BookingServiceArea in Laravel.
export const LUSAKA_CENTRE = { latitude: -15.4167, longitude: 28.2833 };
export const LOCAL_RADIUS_METRES = 50000;
export const LOCAL_AREA_MESSAGE =
  "Choose a point within 50 km of central Lusaka or use City-to-City.";

export function inLocalArea(point?: Point) {
  if (
    !point?.city?.trim() ||
    typeof point.latitude !== "number" ||
    typeof point.longitude !== "number" ||
    Math.abs(point.latitude) > 90 ||
    Math.abs(point.longitude) > 180
  )
    return false;
  const rad = Math.PI / 180;
  const lat = LUSAKA_CENTRE.latitude * rad;
  const a =
    Math.sin(((point.latitude - LUSAKA_CENTRE.latitude) * rad) / 2) ** 2 +
    Math.cos(lat) *
      Math.cos(point.latitude * rad) *
      Math.sin(((point.longitude - LUSAKA_CENTRE.longitude) * rad) / 2) ** 2;
  const metres = 2 * 6371008.7714 * Math.asin(Math.sqrt(a));
  return Math.round(metres * 1000) <= LOCAL_RADIUS_METRES * 1000;
}

export function isInLocalCity(
  point: Point | undefined,
  city: LocalCity | null | undefined,
) {
  return !!city && inLocalArea(city) && inLocalArea(point);
}

type Point = Partial<LocalCity>;
export function cityForPoint(point?: Point): LocalCity | undefined {
  if (!point?.city || point.latitude == null || point.longitude == null) return;
  const city = {
    city: point.city,
    cityDistrict: point.cityDistrict,
    latitude: point.latitude,
    longitude: point.longitude,
  };
  return isInLocalCity(point, city) ? city : undefined;
}

export function validLocalRoute(from?: Point, to?: Point) {
  return (
    isInLocalCity(to, cityForPoint(from)) &&
    (from?.latitude !== to?.latitude || from?.longitude !== to?.longitude)
  );
}
