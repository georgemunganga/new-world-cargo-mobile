export function profileInitials(name?: string) {
  const parts = name?.trim().split(/\s+/u).filter(Boolean) ?? [];
  const first = parts[0];
  if (!first) return "";
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  return (Array.from(first)[0] + (Array.from(last)[0] ?? "")).toUpperCase();
}
