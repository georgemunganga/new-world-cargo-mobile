import { router } from "expo-router";
import { useState, useRef } from "react";
import {
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  View,
} from "react-native";
import { sectionHeadingFont, Text, TextInput } from "@/src/shared/ui/typography";
import { useQueryClient } from "@tanstack/react-query";
import type { CustomerShipment } from "@/src/domain/shipment";
import { repositories } from "@/src/infrastructure/repositories";
import { sendCancellationFeedback } from "@/src/infrastructure/laravel/laravel-shipment-adapter";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DeliveryProgress, DeliverySummary } from "./delivery-progress";
import { cancellationOption } from "../local-waiting-status";
import { orderStopLabel } from "../local-stop-label";
import { PrimaryButton } from "@/src/shared/ui/nwc-ui";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";

const reasonsList = [
  ["courier_requested", "Courier asked me to cancel"],
  ["contact", "Could not reach the courier"],
  ["delay", "Waited too long"],
  ["courier_conduct", "Courier was rude"],
  ["no_progress", "Courier was not heading to pickup"],
  ["vehicle", "Parcel did not fit the vehicle"],
  ["plans_changed", "No longer need the delivery"],
  ["wrong_address", "Wrong pickup or destination"],
] as const;

export function DeliveryCancellation({
  shipment,
  option,
  onDone,
  onRefresh,
  checkOrder,
}: {
  shipment: CustomerShipment | null;
  option: "cancel" | "offline" | "support" | null;
  onDone: () => void;
  onRefresh: () => void;
  checkOrder: () => Promise<CustomerShipment | null>;
}) {
  const colors = useNwcColors();
  const client = useQueryClient();
  const [confirm, setConfirm] = useState<{
    id: string;
    mode: typeof option | "checking";
    revision?: number;
  }>();
  const attempt = useRef(0);
  async function reviewOrder(id: string) {
    const current = ++attempt.current;
    setError("");
    setConfirm({ id, mode: "checking" });
    try {
      const fresh = await checkOrder();
      if (current !== attempt.current) return;
      if (!fresh) throw Error();
      const mode = cancellationOption(fresh, false, 0);
      if (fresh.id !== id || !mode) {
        setConfirm(undefined);
        onRefresh();
        return;
      }
      setConfirm({ id, mode, revision: fresh.revision });
    } catch {
      if (current === attempt.current) setConfirm({ id, mode: "offline" });
    }
  }
  const insets = useSafeAreaInsets();
  const [cancelled, setCancelled] = useState<CustomerShipment>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reasons, select] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const eligible =
    option === "cancel" &&
    confirm?.mode === "cancel" &&
    confirm.revision === shipment?.revision &&
    shipment?.status === "pending" &&
    shipment.service === "local" &&
    shipment.revision &&
    shipment.allowedActions?.includes("cancel");
  async function cancel() {
    if (!shipment || busy || !eligible || confirm?.id !== shipment.id) return;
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
      setCancelled({
        ...shipment,
        cancellationFeeMinor: result.cancellationFeeMinor,
      });
      client.setQueryData(["shipment", result.id], { ...shipment, ...result });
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
      await sendCancellationFeedback(cancelled.id, reasons, comment);
      onDone();
    } catch {
      setError(
        "Delivery cancelled. Feedback could not be sent. Try again or close this sheet.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (cancelled) {
    const details = cancelled.deliveryDetails;
    const feedback = cancelled.id.startsWith("booking-");
    const close = () => {
      if (!busy) onDone();
    };
    return (
      <Modal
        visible
        animationType="slide"
        onRequestClose={close}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{
            flex: 1,
            backgroundColor: colors.surfaceRaised,
            paddingTop: insets.top,
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
          >
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: 26,
                paddingHorizontal: 18,
                paddingTop: 20,
                paddingBottom: 10,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <Text
                    accessibilityRole="header"
                    style={{
                      fontFamily: sectionHeadingFont,
                      fontSize: 21,
                      color: colors.foreground,
                    }}
                  >
                    Delivery cancelled
                  </Text>
                  <Text style={{ color: colors.muted, lineHeight: 20 }}>
                    If this was a mistake, book a new delivery.
                  </Text>
                </View>
                <AppIcon
                  name="package-variant-closed"
                  color={colors.primary}
                  size={42}
                />
              </View>
              <View style={{ paddingVertical: 16 }}>
                <DeliveryProgress index={0} cancelled />
              </View>
              {feedback && (
                <>
                  <Text
                    style={{
                      fontFamily: "Poppins_600SemiBold",
                      color: colors.foreground,
                      marginBottom: 6,
                    }}
                  >
                    What happened? (optional)
                  </Text>
                  {reasonsList.map(([key, label], index) => {
                    const checked = reasons.includes(key);
                    return (
                      <TouchableOpacity
                        key={key}
                        accessibilityRole="checkbox"
                        accessibilityLabel={label}
                        accessibilityState={{ checked }}
                        disabled={busy}
                        onPress={() =>
                          select((old) =>
                            old.includes(key)
                              ? old.filter((k) => k !== key)
                              : [...old, key],
                          )
                        }
                        style={{
                          flexDirection: "row",
                          gap: 16,
                          alignItems: "center",
                          minHeight: 52,
                          paddingVertical: 10,
                          borderTopWidth: index ? 0.5 : 0,
                          borderTopColor: colors.border,
                        }}
                      >
                        <Text
                          style={{
                            flex: 1,
                            fontFamily: "Poppins_500Medium",
                            fontSize: 15,
                            lineHeight: 21,
                            color: colors.foreground,
                          }}
                        >
                          {label}
                        </Text>
                        <View
                          style={{
                            width: 29,
                            height: 29,
                            alignItems: "center",
                            justifyContent: "center",
                            borderRadius: 9,
                            backgroundColor: checked
                              ? colors.primary
                              : colors.surfaceRaised,
                          }}
                        >
                          {checked && (
                            <AppIcon
                              name="check"
                              color={colors.brandNavy}
                              size={20}
                            />
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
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
                      marginVertical: 8,
                      padding: 14,
                      minHeight: 48,
                      borderRadius: 20,
                      color: colors.foreground,
                      backgroundColor: colors.surfaceRaised,
                    }}
                  />
                </>
              )}
            </View>
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: 24,
                padding: 18,
                gap: 16,
              }}
            >
              <View
                style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
              >
                <AppIcon name="credit-card-outline" color={colors.foreground} />
                <Text
                  style={{
                    flex: 1,
                    color: colors.foreground,
                    fontFamily: "Poppins_500Medium",
                  }}
                >
                  {cancelled.cancellationFeeMinor === 0
                    ? "Cancellation fee"
                    : "Payment"}
                </Text>
                <Text style={{ color: colors.muted }}>
                  {cancelled.cancellationFeeMinor === 0
                    ? "No charge"
                    : "See Bills for charges"}
                </Text>
              </View>
              <Text
                selectable
                style={{
                  color: colors.foreground,
                  fontFamily: "Poppins_600SemiBold",
                }}
              >
                Delivery details - {cancelled.code}
              </Text>
              {details && <DeliverySummary details={details} />}
              {[cancelled.origin, cancelled.destination].map((stop, i) => {
                const contact = i ? details?.recipient : details?.sender;
                const person = [contact?.name, contact?.phone]
                  .filter(Boolean)
                  .join("  ");
                return (
                  <View
                    key={i}
                    style={{
                      gap: 6,
                      paddingTop: 12,
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                    }}
                  >
                    <Text style={{ color: colors.muted }}>
                      {i ? "Recipient" : "Sender"}
                    </Text>
                    {!!person && (
                      <Text selectable style={{ color: colors.foreground }}>
                        {person}
                      </Text>
                    )}
                    <Text
                      selectable
                      style={{
                        fontFamily: "Poppins_500Medium",
                        color: colors.foreground,
                      }}
                    >
                      {orderStopLabel({
                        area: stop.area || stop.city,
                        detail: stop.detail || stop.label || "",
                      })}
                    </Text>
                  </View>
                );
              })}
            </View>
          </ScrollView>
          <View
            style={{
              backgroundColor: colors.surface,
              padding: 14,
              paddingBottom: Math.max(insets.bottom, 14),
              gap: 8,
            }}
          >
            {!!error && (
              <>
                <Text accessibilityRole="alert" style={{ color: colors.error }}>
                  {error}
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={close}
                  style={{ padding: 12 }}
                >
                  <Text
                    style={{ textAlign: "center", color: colors.foreground }}
                  >
                    Close without feedback
                  </Text>
                </TouchableOpacity>
              </>
            )}
            <PrimaryButton
              disabled={busy}
              label={busy ? "Sending..." : "Done"}
              onPress={() => void finish()}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
  if (!option || !shipment) return null;
  const checking = confirm?.mode === "checking";
  const changed =
    !!confirm &&
    !checking &&
    (confirm.mode !== option || confirm.revision !== shipment.revision);
  const retry =
    option === "offline" || confirm?.mode === "offline" || changed || !!error;
  const legacy =
    shipment.id.startsWith("booking-") &&
    !shipment.deliveryDetails &&
    option === "support";
  const direct = !!eligible && !retry;
  const dismiss = () => {
    if (!busy) {
      attempt.current++;
      setConfirm(undefined);
      setError("");
    }
  };
  function primaryAction() {
    if (direct) return void cancel();
    if (retry) return void reviewOrder(shipment!.id);
    dismiss();
    router.push({pathname:"/support",params:{delivery:shipment!.code,issue:"cancel"}});
  }
  return (
    <View style={{ alignItems: "center" }}>
      <TouchableOpacity
        accessibilityLabel="Cancel delivery"
        accessibilityHint="Opens cancellation options"
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void reviewOrder(shipment.id)}
        style={{ alignItems: "center", paddingHorizontal: 4, gap: 3 }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: colors.surfaceRaised,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppIcon name="close" size={24} color={colors.foreground} />
        </View>
        <Text
          style={{
            fontFamily: "Poppins_500Medium",
            fontSize: 12,
            color: colors.foreground,
          }}
        >
          Cancel
        </Text>
      </TouchableOpacity>
      <Modal
        visible={confirm?.id === shipment.id}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={dismiss}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(1,18,31,0.42)" }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Dismiss cancellation"
            disabled={busy}
            style={{ flex: 1 }}
            onPress={dismiss}
          />
          <View
            accessibilityViewIsModal
            style={{
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              backgroundColor: colors.surface,
              padding: 18,
              paddingTop: 24,
              paddingBottom: Math.max(18, insets.bottom),
              gap: 8,
            }}
          >
            <Text
              style={{
                fontFamily: sectionHeadingFont,
                fontSize: 21,
                color: colors.foreground,
              }}
            >
              {checking
                ? "Checking delivery..."
                : retry
                  ? "Check delivery status"
                  : direct
                    ? "Cancel delivery?"
                    : "Cancellation options"}
            </Text>
            <Text style={{ fontSize: 15, lineHeight: 22, color: colors.muted }}>
              {checking
                ? "Checking whether this order can still be cancelled."
                : error ||
                  (retry
                    ? changed &&
                      option !== "offline" &&
                      confirm?.mode !== "offline"
                      ? "The order has changed. Check it again before cancelling."
                      : "Reconnect and refresh this order before cancelling."
                    : direct
                      ? "If you cancel now, you will need to book again and wait for a courier."
                      : legacy
                        ? "Online cancellation is unavailable for this booking. Try again or contact Support. Your order is still active."
                        : "This delivery cannot be cancelled in the app. Contact Support for help.")}
            </Text>
            {legacy && !checking && !retry && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => void reviewOrder(shipment.id)}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Text
                  style={{
                    fontFamily: "Poppins_600SemiBold",
                    color: colors.foreground,
                  }}
                >
                  Check again
                </Text>
              </TouchableOpacity>
            )}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
              {[
                checking
                  ? "Checking..."
                  : retry
                    ? "Refresh"
                    : direct
                      ? "Cancel order"
                      : "Contact Support",
                "Keep waiting",
              ].map((item, i) => (
                <TouchableOpacity
                  key={item}
                  disabled={busy || (!i && checking)}
                  accessibilityRole="button"
                  onPress={() => (i ? dismiss() : primaryAction())}
                  style={{
                    flex: 1,
                    borderRadius: 30,
                    backgroundColor: i ? colors.primary : colors.surfaceRaised,
                    minHeight: 54,
                    padding: 10,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      textAlign: "center",
                      fontFamily: "Poppins_600SemiBold",
                      color: i ? colors.brandNavy : colors.foreground,
                    }}
                  >
                    {!i && busy ? "Cancelling..." : item}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
