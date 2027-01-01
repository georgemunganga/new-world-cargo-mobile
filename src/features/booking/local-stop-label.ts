import type { Address } from "@/src/domain/cargo";

// Only format the display. Routing, pricing and submission use the original address.
export function localStopLabel(
  point?: Pick<Address, "label" | "detail">,
  review = false,
) {
  const name = point?.label?.trim();
  const parts = (point?.detail ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const address = parts
    .filter(
      (part, i) => i === 0 || part.toLowerCase() !== parts[i - 1].toLowerCase(),
    )
    .join(", ");
  if (!name || address.toLowerCase().startsWith(name.toLowerCase()))
    return address || name || "";
  if (!review || !address) return name;
  return name + " \u00b7 " + address;
}
