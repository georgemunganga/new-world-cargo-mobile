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

function localJournal(account: string, cancelled: () => boolean) {
  return deliveryJournal(
    {
      getItemAsync: SecureStore.getItemAsync,
      setItemAsync: SecureStore.setItemAsync,
      deleteItemAsync: SecureStore.deleteItemAsync,
    },
    new URL(mobileEnv.apiBaseUrl).hostname,
    "customer",
    account,
    cancelled,
  );
}

export function interruptedReceipts(account: string, cancelled: () => boolean) {
  return localJournal(account, cancelled).pending();
}

export async function customerDeliveryRecovery(
  cancelled: () => boolean,
  account?: string,
) {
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
  if (account !== undefined && String(profile.data.id) !== account)
    throw Error("Delivery account changed.");
  const journal = localJournal(profile.data.id, cancelled);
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
      new Set(rows.map((row) => row.id)).size !== rows.length ||
      new Set(rows.map((row) => row.shipmentId)).size !== rows.length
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
  type RecordToCheck = Awaited<ReturnType<typeof journal.pending>>[number];
  type ExactEvent = {
    id: number;
    assignmentId: number;
    shipmentId: number;
    revision: number;
    actor: string;
    action: string;
    state: string;
    occurredAt: string;
    receipt: string;
  };
  function notFound(error: unknown) {
    return (
      (error as { options?: { status?: number } })?.options?.status === 404
    );
  }
  async function lookup(row: RecordToCheck) {
    if (row.revision > 2147483647)
      throw Error("Invalid confirmation revision.");
    let event: ExactEvent;
    try {
      const response = await client.get<{ data: ExactEvent }>(
        `/api/v1/mobile/customer/assignments/${row.id}/confirmation?revision=${row.revision}`,
      );
      event = response.data;
    } catch (error) {
      if (!notFound(error)) throw error;
      await verifySession();
      return null;
    }
    await verifySession();
    if (
      !Number.isSafeInteger(event?.id) ||
      event.id < 1 ||
      event.assignmentId !== row.id ||
      event.shipmentId !== row.shipmentId ||
      event.revision !== row.revision + 1 ||
      event.actor !== "customer" ||
      event.action !== "confirm" ||
      event.state !== "delivered" ||
      typeof event.receipt !== "string" ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(event.receipt) ||
      typeof event.occurredAt !== "string" ||
      !Number.isFinite(Date.parse(event.occurredAt))
    )
      throw Error("Delivery confirmation could not be verified.");
    const {
      assignmentId,
      shipmentId,
      receipt,
      actor,
      action,
      state,
      revision,
      occurredAt,
    } = event;
    return {
      status: "confirmed" as const,
      assignmentId,
      shipmentId,
      receipt,
      actor,
      action,
      state,
      revision,
      occurredAt,
    };
  }
  async function classify(row: RecordToCheck, rows: DeliveryProof[]) {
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
    ).catch((error: unknown) => {
      if (!notFound(error)) throw error;
      return { kind: "pending" as const };
    });
    // Shipment proof cannot identify the assignment which produced it.
    if (evidence.kind === "owner")
      return { status: "shipment_evidence" as const, evidence };
    return { status: "review_required" as const };
  }
  async function check(id: number) {
    await verifySession();
    const review = await journal.inspect(
      id,
      async (row) => (await lookup(row)) ?? classify(row, await latest()),
    );
    await verifySession();
    return review;
  }
  async function checkAll() {
    await verifySession();
    const reviews = await journal.inspectAll(async (records) => {
      let dashboard: DeliveryProof[] | undefined;
      const matched = new Set<string>();
      const results = [];
      for (const record of records) {
        await verifySession();
        const exact = await lookup(record);
        if (exact) {
          if (matched.has(exact.receipt))
            throw Error("Conflicting delivery receipts.");
          matched.add(exact.receipt);
          results.push(exact);
        } else {
          dashboard ??= await latest();
          results.push(await classify(record, dashboard));
        }
      }
      return results;
    });
    await verifySession();
    return reviews;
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
  return { pending, submit, check, checkAll, finish };
}
