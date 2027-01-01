const labels = {
  searching: "Finding a courier",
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
      (v.stage !== "searching" || Number.isSafeInteger(v.expiresAt)),
  );
}
export function currentStage(
  rows: DeliveryStage[] | undefined,
  id: string,
  now = Date.now(),
) {
  const row = rows?.find((r) => r.shipmentId === id);
  if (
    !row ||
    (row.stage === "searching" && Number(row.expiresAt) * 1000 <= now)
  )
    return;
  return {
    label: labels[row.stage],
    searching: row.stage === "searching",
    expiresAt: row.expiresAt,
  };
}
