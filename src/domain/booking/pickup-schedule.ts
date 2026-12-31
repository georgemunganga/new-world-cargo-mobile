export function isPickupTimeValid(value?: string, now = Date.now()) {
  if (!value) return false;
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!parts) return false;
  const [year,month,day,hour,minute,second] = parts.slice(1).map(Number);
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year,month,0)).getUTCDate() ||
      hour > 23 || minute > 59 || second > 59) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && Math.floor(time / 60000) >= Math.floor(now / 60000);
}
export function pickupTimeLabel(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Choose date and time";
}
