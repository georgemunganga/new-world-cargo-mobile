const labels = {
  matching: "Finding a courier",
  searching: "Finding a courier",
  timed_out: "Search timed out",
  assigned: "Pickup team assigned",
  collected: "Parcel collected",
  handover: "Handing over to driver",
  in_transit: "On the way",
  awaiting_customer: "Confirm delivery",
};
export type DeliveryStage = {
  shipmentId: string;
  stage: keyof typeof labels;
  expiresAt: number | null;
};
export function deliveryStages(input: unknown): DeliveryStage[] {
  if (!Array.isArray(input)) return [];
  return input.filter(
    (v): v is DeliveryStage =>
      typeof v?.shipmentId === "string" &&
      /^[1-9][0-9]*$/.test(v.shipmentId) &&
      typeof v.stage === "string" &&
      Object.prototype.hasOwnProperty.call(labels, v.stage) &&
      (!["searching", "matching"].includes(v.stage) ||
        (Number.isSafeInteger(v.expiresAt) && v.expiresAt > 0)),
  );
}
export function currentStage(
  rows: DeliveryStage[] | undefined,
  id: string,
  now = Date.now(),
) {
  const row = rows?.find((r) => r.shipmentId === id);
  if (!row) return;
  const timed = row.stage === "searching" || row.stage === "matching";
  const phase =
    timed && Number(row.expiresAt) * 1000 <= now ? "timed_out" : row.stage;
  return {
    phase,
    label: labels[phase],
    searching: phase === "searching" || phase === "matching",
    expiresAt: row.expiresAt,
  };
}

export function searchDetail(
  phase: DeliveryStage["stage"],
  expiresAt: number | null,
  now: number,
) {
  if (phase === "timed_out")
    return "No courier accepted in time. Your order is still open.";
  if (phase !== "matching" && phase !== "searching") return;
  const seconds = Math.max(
    0,
    Math.ceil((Number(expiresAt) * 1000 - now) / 1000),
  );
  const time =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  return (
    (phase === "matching"
      ? "Checking nearby couriers"
      : "Waiting for acceptance") +
    "  \u00b7  " +
    time
  );
}
