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
  startedAt?: number | null;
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
    startedAt: row.startedAt,
  };
}

// The duration belongs to the dispatch round, even if tracking opens mid-search.
export function searchClock(
  startedAt: number | null | undefined,
  expiresAt: number,
  now: number,
) {
  const remaining = Math.max(0, expiresAt * 1000 - now);
  const seconds = Math.ceil(remaining / 1000);
  const time =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  const fraction =
    typeof startedAt === "number" &&
    Number.isSafeInteger(startedAt) &&
    startedAt > 0 &&
    startedAt < expiresAt
      ? Math.min(1, remaining / ((expiresAt - startedAt) * 1000))
      : undefined;
  return { time, fraction };
}

export function searchDetail(phase: DeliveryStage["stage"]) {
  if (phase === "timed_out")
    return "No courier accepted in time. Your order is still open.";
  if (phase === "matching") return "Checking nearby couriers";
  if (phase === "searching") return "Waiting for acceptance";
}

export function deliveryMilestone(
  status: string,
  phase?: DeliveryStage["stage"],
) {
  if (status === "delivered") return 4;
  if (["cancelled", "failed"].includes(status)) return null;
  if (
    ["in_transit", "out_for_delivery", "at_destination"].includes(status) ||
    phase === "in_transit" ||
    phase === "awaiting_customer"
  )
    return 3;
  if (status === "picked_up" || phase === "collected" || phase === "handover")
    return 2;
  if (phase === "assigned") return 1;
  return status === "delayed" ? null : 0;
}
