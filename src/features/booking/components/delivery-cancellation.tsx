import { useState } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import type { CustomerShipment } from "@/src/domain/shipment";
import { repositories } from "@/src/infrastructure/repositories";
import { sendCancellationFeedback } from "@/src/infrastructure/laravel/laravel-shipment-adapter";
import { CustomerConfirmationDialog } from "@/src/shared/ui/customer-confirmation-dialog";
import { PrimaryButton } from "@/src/shared/ui/nwc-ui";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { DeliverySheet } from "./local-order-editor";

const groups = [
  [
    "My plans",
    [
      ["plans_changed", "Plans changed"],
      ["wrong_address", "Wrong address"],
      ["another_option", "Found another option"],
    ],
  ],
  [
    "Pickup",
    [
      ["delay", "Wait was too long"],
      ["contact", "Couldn't reach courier"],
    ],
  ],
  [
    "Service",
    [
      ["price", "Price too high"],
      ["vehicle", "Wrong vehicle"],
      ["other", "Other"],
    ],
  ],
] as const;

export function DeliveryCancellation({
  shipment,
  visible,
  onDone,
  onRefresh,
}: {
  shipment: CustomerShipment | null;
  visible: boolean;
  onDone: () => void;
  onRefresh: () => void;
}) {
  const colors = useNwcColors();
  const client = useQueryClient();
  const [confirm, setConfirm] = useState<string>();
  const [cancelled, setCancelled] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reasons, select] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const eligible =
    visible &&
    shipment?.status === "pending" &&
    shipment.service === "local" &&
    shipment.revision &&
    shipment.allowedActions?.includes("cancel");
  async function cancel() {
    if (!shipment || busy || !eligible || confirm !== shipment.id) return;
    setBusy(true);
    setError("");
    try {
      const result = await repositories.shipments.performAction(
        shipment.id,
        "cancel",
        shipment.revision,
      );
      if (result.status !== "cancelled" || result.id !== shipment.id)
        throw Error();
      setCancelled(result.id);
      client.setQueryData(["shipment",result.id],{...shipment,...result});
      for (const key of [
        "shipment",
        "shipments",
        "bookings",
        "customer-dashboard",
      ])
        void client.invalidateQueries({ queryKey: [key] });
    } catch {
      setError(
        "Cancellation not confirmed. Check the latest status before trying again.",
      );
      onRefresh();
    } finally {
      setBusy(false);
      setConfirm(undefined);
    }
  }
  async function finish() {
    if (!cancelled || busy) return;
    if (!reasons.length && !comment.trim()) {
      onDone();
      return;
    }
    setBusy(true);
    try {
      await sendCancellationFeedback(cancelled, reasons, comment);
      onDone();
    } catch {
      setError(
        "Delivery cancelled. Feedback could not be sent. Try again or close this sheet.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (cancelled && cancelled.startsWith("booking-"))
    return (
      <DeliverySheet
        height={620}
        title="Delivery cancelled"
        onClose={() => {
          if (!busy) onDone();
        }}
        footer={
          <PrimaryButton
            disabled={busy}
            label={
              busy
                ? "Sending..."
                : reasons.length || comment.trim()
                  ? "Send feedback"
                  : "Done"
            }
            onPress={() => void finish()}
          />
        }
      >
        <Text
          style={{
            color: colors.foreground,
            fontSize: 19,
            fontFamily: "Poppins_600SemiBold",
          }}
        >
          What happened?
        </Text>
        <Text style={{ color: colors.muted }}>
          Optional. Choose any that apply.
        </Text>
        {groups.map(([heading, items]) => (
          <View key={heading} style={{ gap: 8, marginTop: 14 }}>
            <Text
              style={{
                color: colors.foreground,
                fontFamily: "Poppins_600SemiBold",
              }}
            >
              {heading}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {items.map(([key, label]) => {
                const active = reasons.includes(key);
                return (
                  <TouchableOpacity
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: active }}
                    disabled={busy}
                    key={key}
                    style={{
                      minHeight: 44,
                      borderRadius: 24,
                      paddingHorizontal: 14,
                      flexDirection: "row",
                      gap: 6,
                      alignItems: "center",
                      backgroundColor: active
                        ? colors.primary
                        : colors.surfaceRaised,
                    }}
                    onPress={() =>
                      select((old) =>
                        active ? old.filter((x) => x !== key) : [...old, key],
                      )
                    }
                  >
                    {active && (
                      <AppIcon
                        name="check"
                        size={16}
                        color={colors.primaryInk}
                      />
                    )}
                    <Text
                      style={{
                        color: active ? colors.primaryInk : colors.foreground,
                      }}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}
        <TextInput
          editable={!busy}
          multiline
          maxLength={500}
          placeholder="Add a comment (optional)"
          accessibilityLabel="Optional comment"
          placeholderTextColor={colors.muted}
          value={comment}
          onChangeText={setComment}
          style={{
            marginTop: 16,
            padding: 15,
            minHeight: 88,
            borderRadius: 22,
            textAlignVertical: "top",
            color: colors.foreground,
            backgroundColor: colors.surfaceRaised,
          }}
        />
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: colors.error }}>
            {error}
          </Text>
        )}
      </DeliverySheet>
    );
  if (!eligible && !error) return null;
  return (
    <View style={{ alignItems: "center", paddingVertical: 10, gap: 6 }}>
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: colors.error }}>
          {error}
        </Text>
      )}
      {!!eligible && (
        <TouchableOpacity
          disabled={busy}
          accessibilityRole="button"
          onPress={() => setConfirm(shipment?.id)}
          style={{ alignItems: "center", gap: 6, padding: 10 }}
        >
          <View
            style={{
              backgroundColor: colors.surfaceRaised,
              width: 48,
              height: 48,
              borderRadius: 24,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AppIcon name="close" color={colors.foreground} />
          </View>
          <Text style={{ color: colors.foreground }}>Cancel delivery</Text>
        </TouchableOpacity>
      )}
      <CustomerConfirmationDialog
        visible={!!eligible && !!confirm && confirm === shipment?.id}
        title="Cancel delivery?"
        dismissLabel="Keep delivery"
        detail="This will stop your delivery request. You can't undo this action."
        approveLabel={busy ? "Cancelling..." : "Cancel delivery"}
        tone="danger"
        onDismiss={() => {
          if (!busy) setConfirm(undefined);
        }}
        onApprove={() => void cancel()}
      />
    </View>
  );
}
