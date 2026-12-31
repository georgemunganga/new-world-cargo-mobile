import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Body,
  Card,
  PrimaryButton,
  SecondaryButton,
} from "@/src/shared/ui/nwc-ui";
import { CustomerConfirmationDialog } from "@/src/shared/ui/customer-confirmation-dialog";
import { useAppToast } from "@/src/shared/ui/app-toast";
import {
  confirmReceipt,
  type DeliveryProof,
} from "@/src/infrastructure/laravel/customer-dashboard";

import {
  customerDeliveryRecovery,
  interruptedReceipts,
} from "@/src/infrastructure/laravel/customer-delivery-recovery";

type Recovery = Awaited<ReturnType<typeof customerDeliveryRecovery>>;
type Review = Awaited<ReturnType<Recovery["check"]>>;
const native = Platform.OS !== "web";

export function ReceiptActions({
  items,
  account,
}: {
  items: DeliveryProof[];
  account: string;
}) {
  const [pending, setPending] = useState<
    Awaited<ReturnType<typeof interruptedReceipts>>
  >([]);
  const session = useRef<Recovery | null>(null);
  const [checks, setChecks] = useState<Review[]>([]);
  async function serviceForAccount() {
    if (!session.current)
      session.current = await customerDeliveryRecovery(cancelled, account);
    return session.current;
  }
  const [review, setReview] = useState<{ service: Recovery; check: Review }>();
  const [blocked, setBlocked] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [readFailed, setReadFailed] = useState(false);
  const alive = useRef(false);
  const cancelled = useCallback(() => !alive.current, []);
  const reload = useCallback(async () => {
    if (!native || cancelled()) return;
    try {
      const rows = await interruptedReceipts(account, cancelled);
      if (!cancelled()) {
        setPending(rows);
        setReadFailed(false);
      }
    } catch {
      if (!cancelled()) setReadFailed(true);
    }
  }, [account, cancelled]);
  useEffect(() => {
    alive.current = true;
    void reload();
    return () => {
      alive.current = false;
      session.current = null;
    };
  }, [reload]);
  const [selected, select] = useState<DeliveryProof>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const toast = useAppToast();
  const client = useQueryClient();
  const current = items.find(
    (item) =>
      item.id === selected?.id &&
      item.revision === selected.revision &&
      item.shipmentId === selected.shipmentId &&
      item.code === selected.code,
  );
  async function run(task: () => Promise<void>) {
    if (lock.current || blocked) return;
    if (Date.now() < retryAt) {
      toast.error("Please wait before checking again.");
      return;
    }
    lock.current = true;
    setBusy(true);
    let refresh = true;
    let denied = false;
    try {
      await task();
    } catch (error) {
      if (cancelled()) return;
      session.current = null;
      setChecks([]);
      setReview(undefined);
      const options = (
        error as { options?: { status?: number; retryAfter?: number } }
      )?.options;
      if (options?.status === 401 || options?.status === 403) {
        setPending([]);
        setReview(undefined);
        setBlocked(true);
        denied = true;
        refresh = false;
      } else if (options?.status === 429) {
        setRetryAt(Date.now() + Math.max(1, options.retryAfter || 60) * 1000);
        toast.error("Too many requests. Please wait before checking again.");
        refresh = false;
      } else
        toast.error(
          "Receipt not verified. Check the status before trying again.",
        );
    } finally {
      if (!cancelled()) {
        select(undefined);
        if (!denied) await reload();
        if (refresh && !cancelled()) {
          await Promise.allSettled(
            [
              "customer-dashboard",
              "shipments",
              "shipment",
              "notifications",
            ].map((name) => client.invalidateQueries({ queryKey: [name] })),
          );
        }
        if (!cancelled()) setBusy(false);
      }
      lock.current = false;
    }
  }
  function approve() {
    if (!current) return;
    return run(async () => {
      if (native) await (await serviceForAccount()).submit(current, true);
      else await confirmReceipt(current);
      if (!cancelled()) toast.success("Delivery confirmed.");
    });
  }
  function checkStatus() {
    return run(async () => {
      setChecks([]);
      const service = await serviceForAccount();
      const batch = await service.checkAll();
      if (!cancelled()) setChecks(batch);
    });
  }
  if (blocked) return <Body>Sign in again to review deliveries.</Body>;
  if (readFailed)
    return (
      <SecondaryButton
        label="Retry loading delivery confirmations"
        onPress={() => void reload()}
      />
    );
  const status = review?.check.result.status;
  return (
    <>
      {pending.length > 0 && (
        <Card>
          {pending.map((row) => {
            const check = checks.find(
              (entry) =>
                entry.record.id === row.id &&
                entry.record.startedAt === row.startedAt,
            );
            const name =
              items.find((i) => i.shipmentId === row.shipmentId)?.code ||
              "Shipment #" + row.shipmentId;
            return check ? (
              <SecondaryButton
                key={row.id}
                disabled={busy}
                label={
                  name +
                  " · " +
                  (check.result.status === "confirmed"
                    ? "Confirmed"
                    : "Review needed")
                }
                onPress={() => {
                  if (session.current)
                    setReview({ service: session.current, check });
                }}
              />
            ) : (
              <Body key={row.id}>{name} · Confirmation interrupted</Body>
            );
          })}
          <SecondaryButton
            disabled={busy}
            label={
              pending.length > 1
                ? "Check all confirmations"
                : "Check confirmation"
            }
            onPress={() => void checkStatus()}
          />
          <SecondaryButton
            disabled={busy}
            label="Contact support"
            onPress={() => router.push("/support")}
          />
        </Card>
      )}
      {review && (
        <CustomerConfirmationDialog
          visible={!busy}
          title={
            status === "confirmed"
              ? "Delivery confirmed"
              : "Confirmation needs review"
          }
          detail={
            status === "confirmed"
              ? "Your receipt was recorded. You can clear this reminder."
              : status === "awaiting_confirmation"
                ? "This parcel still awaits confirmation. Clearing the reminder lets you review the parcel again. It sends nothing."
                : "We could not verify this confirmation. Check with support before clearing the reminder. Clearing it sends nothing."
          }
          approveLabel="Clear reminder"
          onDismiss={() => setReview(undefined)}
          onApprove={() =>
            void run(async () => {
              await review.service.finish(review.check.record, true);
              if (!cancelled()) {
                setReview(undefined);
                setChecks((rows) => rows.filter((row) => row !== review.check));
              }
            })
          }
        />
      )}
      {items
        .filter(
          (item) =>
            !pending.some(
              (row) => row.id === item.id || row.shipmentId === item.shipmentId,
            ),
        )
        .map((item) => (
          <Card key={item.id}>
            <PrimaryButton
              disabled={busy}
              label={"Confirm receipt · " + item.code}
              onPress={() => select(item)}
            />
            <SecondaryButton
              label="Report a delivery problem"
              onPress={() =>
                router.push({
                  pathname: "/support",
                  params: { delivery: item.code },
                })
              }
            />
          </Card>
        ))}
      <CustomerConfirmationDialog
        visible={!!current}
        title="Have you received this parcel?"
        detail={
          "Confirm only after you personally receive " +
          (current?.code ?? "") +
          " and check all pieces."
        }
        approveLabel={busy ? "Confirming…" : "I have received it"}
        onDismiss={() => select(undefined)}
        onApprove={() => void approve()}
      />
    </>
  );
}
