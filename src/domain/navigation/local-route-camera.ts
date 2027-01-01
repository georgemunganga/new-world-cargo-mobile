type Point = { latitude: number; longitude: number };

// Google Maps uses 256 logical pixels per world tile at zoom zero.
// Reserve space for pin heads and controls inside the unobscured viewport.
export function localRouteCamera(
  points: readonly Point[],
  width: number,
  height: number,
) {
  if (!points.length || width <= 0 || height <= 0) return;
  let west = Infinity,
    east = -Infinity,
    north = -Infinity,
    south = Infinity;
  for (const { latitude, longitude } of points) {
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) >= 85
    )
      return;
    const y = Math.asinh(Math.tan((latitude * Math.PI) / 180));
    north = Math.max(north, y);
    south = Math.min(south, y);
    west = Math.min(west, longitude);
    east = Math.max(east, longitude);
  }
  const dx = (256 * (east - west)) / 360;
  const dy = (256 * (north - south)) / (2 * Math.PI);
  const scale = Math.min(
    Math.max(48, width - 156) / dx,
    Math.max(48, height - 176) / dy,
  );
  const zoom =
    points.length === 1 ? 15 : Math.min(16, Math.max(5, Math.log2(scale)));
  return {
    center: {
      latitude: (Math.atan(Math.sinh((north + south) / 2)) * 180) / Math.PI,
      longitude: (west + east) / 2,
    },
    zoom,
  };
}

// Begin at the pickup, then reveal the road and both pins. The cap keeps
// long routes from zooming across the entire city at street-level speed.
export function pickupStartZoom(routeZoom: number) {
  return Math.min(17.5, Math.max(15, routeZoom + 1.8));
}

// Native circles use metres. Scale them to the visible map width as it moves.
export function pickupScanRadius(
  latitude: number,
  longitudeDelta: number,
  width: number,
) {
  const metresAcross =
    Math.abs(longitudeDelta) * 111320 * Math.cos((latitude * Math.PI) / 180);
  return Math.max(2, metresAcross * Math.min(0.39, 160 / Math.max(width, 1)));
}
