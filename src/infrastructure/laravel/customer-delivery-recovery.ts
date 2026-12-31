import * as SecureStore from "expo-secure-store";
import { createApiClient } from "@/src/infrastructure/api/client";
import { getSessionToken } from "@/src/infrastructure/core/auth";
import { mobileEnv } from "@/src/infrastructure/config/env";
import {
  confirmReceipt,
  pendingReceipts,
  type DeliveryProof,
} from "./customer-dashboard";
import { deliveryEvidence } from "./delivery-evidence";
import { deliveryJournal } from "./delivery-journal";

export async function customerDeliveryRecovery(cancelled: () => boolean) {
  const token = await getSessionToken();
  if (!token || cancelled()) throw Error("Sign in to review deliveries.");
  async function verifySession() {
    if (cancelled() || (await getSessionToken()) !== token || cancelled())
      throw Error("Delivery session changed.");
  }
  const client = createApiClient({
    mobileClient: true,
    getAuthToken: async () => {
      await verifySession();
      return token;
    },
  });
  const profile = await client.get<{ data: { id: string } }>("/api/v1/profile");
  await verifySession();
  const journal = deliveryJournal(
    {
      getItemAsync: SecureStore.getItemAsync,
      setItemAsync: SecureStore.setItemAsync,
      deleteItemAsync: SecureStore.deleteItemAsync,
    },
    new URL(mobileEnv.apiBaseUrl).hostname,
    "customer",
    profile.data.id,
    cancelled,
  );
  async function latest() {
    const response = await client.get<{
      data: { awaitingConfirmation: unknown[] };
    }>("/api/v1/mobile/customer/dashboard");
    await verifySession();
    if (!Array.isArray(response.data?.awaitingConfirmation))
      throw Error("Invalid delivery dashboard.");
    const rows = pendingReceipts(response.data);
    if (
      rows.length !== response.data.awaitingConfirmation.length ||
      new Set(rows.map((row) => row.id)).size !== rows.length
    )
      throw Error("Refresh the delivery list.");
    return rows;
  }
  async function submit(item: DeliveryProof, confirmed: boolean) {
    const original = { ...item };
    if (
      confirmed !== true ||
      !pendingReceipts({ awaitingConfirmation: [original] }).length ||
      original.revision > 2147483647
    )
      throw Error("Confirm receipt of the selected delivery first.");
    await verifySession();
    const event = await journal.submit(
      { ...original, state: "awaiting_customer", action: "confirm" },
      async () => {
        const rows = await latest();
        const current = rows.find((row) => row.id === original.id);
        if (
          !current ||
          current.shipmentId !== original.shipmentId ||
          current.revision !== original.revision ||
          current.code !== original.code
        )
          throw Error("Delivery changed. Review it before confirming.");
        return () => confirmReceipt(current, client);
      },
    );
    await verifySession();
    return event;
  }
  async function check(id: number) {
    await verifySession();
    const review = await journal.inspect(id, async (row) => {
      const rows = await latest();
      const current = rows.find(
        (item) => item.id === row.id || item.shipmentId === row.shipmentId,
      );
      if (current)
        return {
          status:
            current.id === row.id &&
            current.shipmentId === row.shipmentId &&
            current.revision === row.revision
              ? ("awaiting_confirmation" as const)
              : ("changed" as const),
        };
      const evidence = await deliveryEvidence(
        String(row.shipmentId),
        undefined,
        client,
      );
      // Shipment proof cannot identify the assignment which produced it.
      if (evidence.kind === "owner")
        return { status: "shipment_evidence" as const, evidence };
      return { status: "review_required" as const };
    });
    await verifySession();
    return review;
  }
  async function pending() {
    await verifySession();
    const rows = await journal.pending();
    await verifySession();
    return rows;
  }
  async function finish(
    record: Parameters<typeof journal.finish>[0],
    confirmed: boolean,
  ) {
    await verifySession();
    return journal.finish(record, confirmed);
  }
  return { pending, submit, check, finish };
}
