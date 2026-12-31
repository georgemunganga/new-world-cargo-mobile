import { apiClient } from "@/src/infrastructure/api/client";

type Evidence =
  | { kind: "pending" }
  | { kind: "legacy"; occurredAt: string | null }
  | { kind: "owner"; occurredAt: string; receipt: string };

type RawProof = {
  shipmentId: string;
  occurredAt: string | null;
  method: string | null;
  receipt: string | null;
};

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// Read-only reconciliation. A missing proof must never trigger a confirmation.
export async function deliveryEvidence(
  shipmentId: string,
  expectedReceipt?: string,
  client = apiClient,
): Promise<Evidence> {
  if (typeof shipmentId !== "string" || !/^[1-9]\d{0,18}$/.test(shipmentId))
    throw Error("Invalid shipment reference");
  const { data } = await client.get<{ data: RawProof | null }>(
    `/api/v1/shipments/${shipmentId}/proof-of-delivery`,
  );
  if (data === null) return { kind: "pending" };
  if (
    data?.shipmentId !== shipmentId ||
    (data.occurredAt !== null &&
      (typeof data.occurredAt !== "string" ||
        !Number.isFinite(Date.parse(data.occurredAt))))
  )
    throw Error("Invalid delivery evidence");
  const { method, occurredAt, receipt } = data;
  if (
    expectedReceipt !== undefined &&
    (method !== "customer_confirmation" || receipt !== expectedReceipt)
  )
    throw Error("Delivery receipt mismatch");
  if (
    method === "customer_confirmation" &&
    occurredAt &&
    typeof receipt === "string" &&
    uuid.test(receipt)
  )
    return { kind: "owner", occurredAt, receipt };
  if ((method === "recorded" || method === null) && receipt === null)
    return { kind: "legacy", occurredAt };
  throw Error("Unverified delivery evidence");
}
