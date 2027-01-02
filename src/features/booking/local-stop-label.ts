import type { Address } from "@/src/domain/cargo";

// Only format the display. Routing, pricing and submission use the original address.
export function localStopLabel(
  point?: Pick<Address, "label" | "detail">,
  review = false,
) {
  const name = uniqueAddress(point?.label);
  const address = uniqueAddress(point?.detail);
  if (!name || address.toLowerCase().startsWith(name.toLowerCase()))
    return address || name || "";
  if (!review || !address) return name;
  return name + " \u00b7 " + address;
}

function uniqueAddress(detail?: string) {
  const parts = (detail ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  return parts
    .filter((part) => {
      const key = part.toLowerCase();
      const tail = key.split(/\s+[\u00b7-]\s+/).pop() || key;
      if (seen.has(key) || seen.has(tail)) return false;
      seen.add(key);
      seen.add(tail);
      return true;
    })
    .join(", ");
}

export function orderStopLabel({
  detail,
  area,
}: Pick<Address, "detail" | "area">) {
  const address = localStopLabel({ detail });
  const district = localStopLabel({ detail: area });
  const components = new Set<string>();
  const parts = [];
  for (const part of [address, district].flatMap((value) =>
    value.split(", "),
  )) {
    const key = part.trim().toLowerCase();
    const tail = key.split(/\s+[\u00b7-]\s+/).pop() || key;
    if (!key || components.has(key) || components.has(tail)) continue;
    parts.push(part);
    components.add(key);
    components.add(tail);
  }
  return parts.join(", ");
}

export function customStopLabel(point?: Address) {
  if (!point) return "";
  const label = localStopLabel(point, true);
  // Geocoded detail already includes the formatted address. Its area may be a
  // neighbourhood that belongs before the city, not after the country.
  if (
    point.label &&
    point.latitude != null &&
    point.longitude != null &&
    !point.branchId
  )
    return label;
  const parts = label
    .split(/[,\u00b7]/)
    .map((part) => part.trim().toLowerCase());
  return [
    label,
    ...[point.area, point.city]
      .flatMap((value) => (value ?? "").split(",").map((part) => part.trim()))
      .filter((value) => {
        const key = value?.trim().toLowerCase();
        if (!key || parts.includes(key)) return false;
        parts.push(key);
        return true;
      }),
  ]
    .filter(Boolean)
    .join(", ");
}
