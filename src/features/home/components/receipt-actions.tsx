import { useRef, useState } from "react";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Card, PrimaryButton, SecondaryButton } from "@/src/shared/ui/nwc-ui";
import { CustomerConfirmationDialog } from "@/src/shared/ui/customer-confirmation-dialog";
import { useAppToast } from "@/src/shared/ui/app-toast";
import {
  confirmReceipt,
  type DeliveryProof,
} from "@/src/infrastructure/laravel/customer-dashboard";

export function ReceiptActions({ items }: { items: DeliveryProof[] }) {
  const [selected, select] = useState<DeliveryProof>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const toast = useAppToast();
  const client = useQueryClient();
  const current = items.find(
    (item) => item.id === selected?.id && item.revision === selected.revision,
  );
  async function approve() {
    if (!current || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await confirmReceipt(current);
      toast.success("Delivery confirmed.");
    } catch {
      toast.error(
        "Receipt not verified. Check the refreshed status before retrying.",
      );
    } finally {
      select(undefined);
      await Promise.all(
        ["customer-dashboard", "shipments", "shipment", "notifications"].map(
          (name) => client.invalidateQueries({ queryKey: [name] }),
        ),
      );
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <>
      {items.map((item) => (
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
