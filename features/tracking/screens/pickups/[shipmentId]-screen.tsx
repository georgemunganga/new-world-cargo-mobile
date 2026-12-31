import { minimumTouchTarget } from "@/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { ListSkeleton } from "@/ui/skeleton";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import { AppIcon } from "@/ui/app-icon";
import { CustomerConfirmationDialog } from "@/ui/customer-confirmation-dialog";
import {
  Card,
  IconButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StatusBadge,
} from "@/ui/nwc-ui";
import {
  pickupSlots,
  pickupSlotFor,
  pickupStatusLabel,
} from "@/lib/domain/pickup";
import {
  getCustomerApprovalPresentation,
  type CustomerApprovalKind,
} from "@/lib/customer-approval";

import { usePickupManagement } from "@/lib/use-cases/use-pickup-management";

type PickupMode = "overview" | "reschedule";

export default function PickupManagementScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { shipmentId } = useLocalSearchParams<{ shipmentId: string }>();
  const {
    pickups,
    reschedulePickup,
    cancelPickup,
    requestPickupHelp,
    restorePickup,
    status,
    errorMessage,
    actionErrorMessage,
    clearActionError,
    refresh,
  } = usePickupManagement();
  const pickup = pickups.find((item) => item.shipmentId === shipmentId);
  const [mode, setMode] = useState<PickupMode>("overview");
  const [pendingApproval, setPendingApproval] =
    useState<CustomerApprovalKind | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [localActionError, setLocalActionError] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("today-pm");
  useEffect(() => {
    if (pickup?.scheduledSlotId) setSelectedSlotId(pickup.scheduledSlotId);
  }, [pickup?.scheduledSlotId]);
  if (!pickup)
    return (
      <PickupStateScreen
        status={status}
        message={errorMessage}
        onRetry={refresh}
      />
    );
  const slot = pickupSlotFor(pickup.scheduledSlotId);
  const isClosed = pickup.status === "cancelled";
  const approval = pendingApproval
    ? getCustomerApprovalPresentation(
        pendingApproval,
        pendingApproval === "reschedule-pickup"
          ? pickupSlots.find((item) => item.id === selectedSlotId)?.label
          : undefined,
      )
    : getCustomerApprovalPresentation("pickup-help");
  const visibleActionError = actionErrorMessage || localActionError;
  const approveAction = async () => {
    if (!pendingApproval || submittingAction) return;
    setLocalActionError("");
    clearActionError();
    setSubmittingAction(true);
    try {
      const updatedPickup =
        pendingApproval === "reschedule-pickup"
          ? await reschedulePickup(pickup.shipmentId, selectedSlotId)
          : pendingApproval === "cancel-pickup"
            ? await cancelPickup(pickup.shipmentId)
            : await requestPickupHelp(pickup.shipmentId);
      if (!updatedPickup) {
        setLocalActionError("We couldn't update this pickup. Please try again.");
        return;
      }
      setPendingApproval(null);
      setMode("overview");
    } finally {
      setSubmittingAction(false);
    }
  };
  const scheduleAgain = async () => {
    if (submittingAction) return;
    setLocalActionError("");
    clearActionError();
    setSubmittingAction(true);
    try {
      const restoredPickup = await restorePickup(pickup.shipmentId);
      if (!restoredPickup) {
        setLocalActionError("We couldn't update this pickup. Please try again.");
        return;
      }
      setMode("reschedule");
    } finally {
      setSubmittingAction(false);
    }
  };
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <Text style={styles.headerTitle}>Pickup</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.lead}>
            <Text style={styles.title}>Manage pickup</Text>
            <Text style={styles.detail}>
              Keep collection details clear before your cargo begins its
              journey.
            </Text>
          </View>
          <Card style={styles.summary}>
            <View style={styles.summaryHead}>
              <View style={styles.summaryIcon}>
                <AppIcon
                  name="clock-time-four-outline"
                  size={22}
                  color={nwcColors.primaryInk}
                />
              </View>
              <StatusBadge
                label={pickupStatusLabel(pickup.status)}
                tone={
                  isClosed
                    ? "neutral"
                    : pickup.status === "needs-support"
                      ? "warning"
                      : "info"
                }
              />
            </View>
            <Text style={styles.slot}>{slot.label}</Text>
            <Text style={styles.summaryDetail}>{pickup.location}</Text>
            <View style={styles.point}>
              <AppIcon
                name="map-marker-outline"
                size={16}
                color={nwcColors.foreground}
              />
              <Text style={styles.pointText}>{pickup.collectionPoint}</Text>
            </View>
          </Card>
          {mode === "reschedule" ? (
            <ReschedulePanel
              selectedSlotId={selectedSlotId}
              onSelect={setSelectedSlotId}
              onCancel={() => setMode("overview")}
              onConfirm={() => {
                setLocalActionError("");
                clearActionError();
                setPendingApproval("reschedule-pickup");
              }}
            />
          ) : null}
          {mode === "overview" ? (
            <View style={styles.actions}>
              {isClosed ? (
                <PrimaryButton
                  label={submittingAction ? "Updating pickup..." : "Schedule again"}
                  icon="calendar-clock-outline"
                  disabled={submittingAction}
                  onPress={() => void scheduleAgain()}
                />
              ) : (
                <>
                  <PrimaryButton
                    label="Reschedule pickup"
                    icon="calendar-clock-outline"
                    onPress={() => {
                      setLocalActionError("");
                      clearActionError();
                      setMode("reschedule");
                    }}
                  />
                  <SecondaryButton
                    label="I need pickup help"
                    onPress={() => {
                      setLocalActionError("");
                      clearActionError();
                      setPendingApproval("pickup-help");
                    }}
                  />
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Cancel pickup"
                    onPress={() => {
                      setLocalActionError("");
                      clearActionError();
                      setPendingApproval("cancel-pickup");
                    }}
                    style={[styles.cancelLink, minimumTouchTarget]}
                  >
                    <Text style={styles.cancelLinkText}>Cancel pickup</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          ) : null}
          {visibleActionError ? (
            <Text accessibilityRole="alert" style={styles.actionError}>
              {visibleActionError}
            </Text>
          ) : null}
          {pickup.status === "needs-support" ? (
            <Card style={styles.supportState}>
              <AppIcon name="headset" size={22} color={nwcColors.foreground} />
              <View style={styles.supportCopy}>
                <Text style={styles.supportTitle}>Support case created</Text>
                <Text style={styles.supportDetail}>
                  A pickup support update will appear here.
                </Text>
              </View>
            </Card>
          ) : null}
        </ScrollView>
        <CustomerConfirmationDialog
          visible={Boolean(pendingApproval)}
          {...approval}
          actionError={visibleActionError || undefined}
          submitting={submittingAction}
          onDismiss={() => {
            if (submittingAction) return;
            setLocalActionError("");
            clearActionError();
            setPendingApproval(null);
          }}
          onApprove={() => void approveAction()}
        />
      </View>
    </Screen>
  );
}

function PickupStateScreen({
  status,
  message,
  onRetry,
}: {
  status: "idle" | "loading" | "success" | "empty" | "error" | "updating";
  message?: string;
  onRetry: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const loading = status === "idle" || status === "loading";
  if (loading)
    return (
      <Screen>
        <View style={{ padding: 20, gap: 16 }}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <ListSkeleton count={2} />
        </View>
      </Screen>
    );
  const error = status === "error";
  return (
    <Screen>
      <View style={styles.unavailable}>
        <View style={styles.stateIcon}>
          <AppIcon
            name={error ? "alert-circle-outline" : "clock-time-four-outline"}
            size={24}
            color={nwcColors.primaryInk}
          />
        </View>
        <Text style={styles.title}>
          {loading
            ? "Loading pickup"
            : error
              ? "Pickup could not load"
              : "No pickup to manage"}
        </Text>
        <Text style={styles.detail}>
          {loading
            ? "Checking collection details."
            : error
              ? message || "Try again when your connection is stable."
              : "This shipment does not currently have a pickup action."}
        </Text>
        {error ? <PrimaryButton label="Try again" onPress={onRetry} /> : null}
      </View>
    </Screen>
  );
}

function ReschedulePanel({
  selectedSlotId,
  onSelect,
  onCancel,
  onConfirm,
}: {
  selectedSlotId: string;
  onSelect: (slotId: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <Card style={styles.panel}>
      <Text style={styles.panelTitle}>Choose a new window</Text>
      <View style={styles.slots}>
        {pickupSlots.map((slot) => (
          <TouchableOpacity
            key={slot.id}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedSlotId === slot.id }}
            accessibilityLabel={`Use ${slot.label}`}
            onPress={() => onSelect(slot.id)}
            style={[
              [
                styles.slotRow,
                selectedSlotId === slot.id && styles.slotRowSelected,
              ],
              minimumTouchTarget,
            ]}
          >
            <View style={styles.slotCopy}>
              <Text style={styles.slotLabel}>{slot.label}</Text>
              <Text style={styles.slotDetail}>{slot.detail}</Text>
            </View>
            {selectedSlotId === slot.id ? (
              <AppIcon
                name="check-circle"
                size={20}
                color={nwcColors.success}
              />
            ) : null}
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.panelActions}>
        <SecondaryButton label="Back" onPress={onCancel} />
        <PrimaryButton label="Confirm" icon="check" onPress={onConfirm} />
      </View>
    </Card>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: {
      flex: 1,
      paddingHorizontal: 20,
      paddingTop: 16,
      backgroundColor: nwcColors.background,
    },
    header: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerTitle: {
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 20,
      fontFamily: "Poppins_600SemiBold",
    },
    headerSpacer: { width: 44, height: 44 },
    content: { paddingTop: 24, paddingBottom: 44, gap: 20 },
    lead: { gap: 4 },
    eyebrow: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      letterSpacing: 0.6,
      textTransform: "uppercase",
      fontFamily: "Poppins_600SemiBold",
    },
    title: {
      color: nwcColors.foreground,
      fontSize: 29,
      lineHeight: 37,
      letterSpacing: -0.5,
      fontFamily: "Poppins_600SemiBold",
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
    },
    summary: { gap: 10, padding: 16 },
    summaryHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    summaryIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: nwcColors.primary,
    },
    slot: {
      color: nwcColors.foreground,
      fontSize: 18,
      lineHeight: 24,
      fontFamily: "Poppins_600SemiBold",
    },
    summaryDetail: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_500Medium",
    },
    point: {
      minHeight: 36,
      paddingHorizontal: 10,
      borderRadius: 12,
      alignItems: "center",
      flexDirection: "row",
      gap: 6,
      backgroundColor: nwcColors.surfaceNavyTint,
    },
    pointText: {
      flex: 1,
      color: nwcColors.foreground,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_700Bold",
    },
    actions: { gap: 10 },
    cancelLink: {
      minHeight: 44,
      justifyContent: "center",
      alignItems: "center",
    },
    cancelLinkText: {
      color: nwcColors.error,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    actionError: {
      color: nwcColors.error,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_700Bold",
    },
    panel: { gap: 12, padding: 16 },
    panelTitle: {
      color: nwcColors.foreground,
      fontSize: 18,
      lineHeight: 24,
      fontFamily: "Poppins_600SemiBold",
    },
    panelDetail: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
    slots: { gap: 7 },
    slotRow: {
      minHeight: 61,
      paddingHorizontal: 11,
      borderRadius: 15,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: nwcColors.surface,
    },
    slotRowSelected: {
      backgroundColor: nwcColors.surfaceAccent,
      borderWidth: 1,
      borderColor: nwcColors.primary,
    },
    slotCopy: { flex: 1, gap: 1 },
    slotLabel: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    slotDetail: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_500Medium",
    },
    panelActions: { flexDirection: "row", gap: 9, marginTop: 2 },
    supportState: {
      minHeight: 76,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: nwcColors.surfaceNavyTint,
    },
    supportCopy: { flex: 1, gap: 2 },
    supportTitle: {
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    supportDetail: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    unavailable: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
      paddingHorizontal: 28,
      backgroundColor: nwcColors.background,
    },
    stateIcon: {
      width: 58,
      height: 58,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
  });
