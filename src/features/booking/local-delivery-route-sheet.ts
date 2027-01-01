export type LocalDeliveryRouteTarget = "from" | "to";
const localDeliveryCompactSheetHeight = 414;

export type RouteSnap = "hidden" | "compact" | "full";

export function settleRouteSheet(
  snap: RouteSnap,
  distance: number,
  velocity: number,
  editing: boolean,
): RouteSnap {
  if (distance < -44 || (distance < -10 && velocity < -0.5)) return "full";
  if (distance > 110 || (distance > 12 && velocity > 0.85)) return "hidden";
  if (distance > 44)
    return editing || snap === "compact" ? "hidden" : "compact";
  return snap;
}

export function routeSheetHeight(
  snap: RouteSnap,
  viewport: number,
  top: number,
  keyboardTop?: number,
) {
  const available = Math.max(
    0,
    Math.min(viewport, keyboardTop ?? viewport) - top - 8,
  );
  if (snap === "hidden") return 0;
  return snap === "full"
    ? available
    : Math.min(
        available,
        Math.max(localDeliveryCompactSheetHeight, Math.round(viewport * 0.56)),
      );
}
