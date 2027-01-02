type Point = {
  latitude?: number;
  longitude?: number;
  countryCode?: string;
  country?: string;
};
export function pin(p?: Point) {
  const latitude = p?.latitude,
    longitude = p?.longitude;
  if (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    (latitude !== 0 || longitude !== 0)
  )
    return { latitude, longitude };
}
function overseas(p: Point) {
  return (
    !/^(ZM|ZMB|Zambia)$/i.test(p.countryCode?.trim() ?? "") &&
    !/^(ZM|ZMB|Zambia)$/i.test(p.country?.trim() ?? "")
  );
}
export function matchingOriginOffices<T extends Point & { branchId?: string }>(
  offices: T[],
  place: Point,
) {
  if (!overseas(place)) return [];
  const center = pin(place);
  const rad = Math.PI / 180;
  function distance(p: Point) {
    const q = pin(p);
    if (!center || !q) return Infinity;
    return (
      Math.sin(((q.latitude - center.latitude) * rad) / 2) ** 2 +
      Math.cos(center.latitude * rad) *
        Math.cos(q.latitude * rad) *
        Math.sin(((q.longitude - center.longitude) * rad) / 2) ** 2
    );
  }
  return offices
    .filter((o) => {
      if (!o.branchId || !overseas(o)) return false;
      const code = place.countryCode?.trim().toUpperCase(),
        other = o.countryCode?.trim().toUpperCase();
      if (code && other) return code === other;
      const name = place.country?.trim().toLowerCase();
      return !!name && name === o.country?.trim().toLowerCase();
    })
    .sort((a, b) => distance(a) - distance(b));
}
