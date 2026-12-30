export type Point = {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  capturedAt: number;
  expiresAt: number;
};
export type PositionResponse = {
  serverTime?: number;
  watchUntil?: number;
  position?: Point | null;
  status?: string;
  expiresAt?: number;
  latitude?: number;
  longitude?: number;
  capturedAt?: number;
};
export function authorizedPoint(
  data: PositionResponse,
  sent: number,
  now: number,
  requestExpiry?: number,
) {
  const live = requestExpiry === undefined;
  const point = live
    ? data.position
    : data.status === "shared"
      ? (data as Point)
      : undefined;
  if (
    !point ||
    ![point.latitude, point.longitude, point.capturedAt, point.expiresAt].every(
      Number.isFinite,
    ) ||
    Math.abs(point.latitude) > 90 ||
    Math.abs(point.longitude) > 180
  )
    return;
  if (
    live &&
    (!Number.isFinite(data.watchUntil) ||
      !Number.isFinite(data.serverTime) ||
      !Number.isFinite(point.accuracyMeters) ||
      point.accuracyMeters! <= 0 ||
      point.accuracyMeters! > 100)
  )
    return;
  const end = live
    ? Math.min(data.watchUntil!, point.expiresAt)
    : Math.min(point.expiresAt, requestExpiry, point.capturedAt + 20);
  const remaining = live
    ? (end - data.serverTime!) * 1000 - (now - sent)
    : end * 1000 - Date.now();
  if (!(remaining > 0)) return;
  return {
    latitude: point.latitude,
    longitude: point.longitude,
    accuracyMeters: point.accuracyMeters,
    capturedAt: point.capturedAt,
    until: now + remaining,
  };
}
