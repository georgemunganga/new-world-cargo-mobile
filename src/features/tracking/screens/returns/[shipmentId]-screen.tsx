import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";

import { CustomerConfirmationDialog } from "@/src/shared/ui/customer-confirmation-dialog";
import {
  Card,
  IconButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StatusBadge,
} from "@/src/shared/ui/nwc-ui";
import {
  isReturnEligible,
  returnHandovers,
  returnReasons,
  type ReturnHandover,
  type ReturnReason,
} from "@/src/domain/return-request";
import { toUiShipment } from "@/src/features/tracking/shipment-ui-mapper";

import { useCustomerShipment } from "@/src/features/tracking/hooks/use-customer-shipment";
import { useReturnRequests } from "@/src/features/returns/hooks/use-return-requests";

type ReturnStep = "reason" | "handover" | "review" | "submitted";

export default function ReturnRequestScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { shipmentId } = useLocalSearchParams<{ shipmentId: string }>();
  const shipmentState = useCustomerShipment(shipmentId);
  const shipment = shipmentState.shipment
    ? toUiShipment(shipmentState.shipment)
    : null;
  const { requests, submitReturn, status: returnStatus } = useReturnRequests();
  const [step, setStep] = useState<ReturnStep>(
    requests.some((item) => item.shipmentId === shipmentId)
      ? "submitted"
      : "reason",
  );
  const [reason, setReason] = useState<ReturnReason>("damaged");
  const [handover, setHandover] = useState<ReturnHandover>("courier-pickup");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const request = requests.find(
    (item) =>
      item.shipmentId === shipment?.id || item.shipmentId === shipmentId,
  );
  useEffect(() => {
    if (request) setStep("submitted");
  }, [request]);
  if (!shipment)
    return (
      <ReturnStateScreen
        status={shipmentState.status}
        message={shipmentState.errorMessage}
        onRetry={shipmentState.refresh}
      />
    );
  if (!isReturnEligible(shipment))
    return (
      <Screen>
        <View style={styles.page}>
          <View style={styles.header}>
            <IconButton
              label="Go back"
              icon="arrow-left"
              onPress={() => router.back()}
            />
            <Text style={styles.headerTitle}>Return</Text>
            <View style={styles.headerSpacer} />
          </View>
          <View style={styles.unavailable}>
            <Text style={styles.title}>Return unavailable</Text>
            <Text style={styles.detail}>
              Returns can be requested after delivery is confirmed.
            </Text>
          </View>
        </View>
      </Screen>
    );
  const selectedReason = returnReasons.find((item) => item.id === reason)!;
  const selectedHandover = returnHandovers.find(
    (item) => item.id === handover,
  )!;
  const submit = async () => {
    const request = await submitReturn({ shipment, reason, handover });
    if (!request) return;
    setConfirmOpen(false);
    setStep("submitted");
  };
  const submitting = returnStatus === "submitting";
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <Text style={styles.headerTitle}>Return</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {step === "submitted" ? (
            <SubmittedState
              requestLabel={request?.createdLabel ?? "Just now"}
              handover={request?.handover ?? handover}
              onBack={() => router.back()}
            />
          ) : (
            <>
              <View style={styles.lead}>
                <Text style={styles.title}>Request a return</Text>
                <Text style={styles.detail}>
                  Tell us why, choose handover, then confirm your request.
                </Text>
              </View>
              <Card style={styles.shipmentCard}>
                <Text style={styles.shipmentTitle}>{shipment.title}</Text>
                <Text style={styles.shipmentRoute}>
                  {shipment.pickup.city} → {shipment.destination.city}
                </Text>
                <StatusBadge label="Delivered" tone="success" />
              </Card>
              {step === "reason" ? (
                <SelectionPanel
                  title="Why are you returning?"
                  options={returnReasons}
                  value={reason}
                  onChange={setReason}
                />
              ) : null}
              {step === "handover" ? (
                <SelectionPanel
                  title="How should we receive it?"
                  options={returnHandovers}
                  value={handover}
                  onChange={setHandover}
                />
              ) : null}
              {step === "review" ? (
                <ReviewCard
                  reason={selectedReason}
                  handover={selectedHandover}
                />
              ) : null}
            </>
          )}
        </ScrollView>
        {step !== "submitted" ? (
          <View style={styles.footer}>
            {step === "reason" ? (
              <PrimaryButton
                label="Continue"
                icon="arrow-right"
                onPress={() => setStep("handover")}
              />
            ) : step === "handover" ? (
              <>
                <SecondaryButton
                  label="Back"
                  onPress={() => setStep("reason")}
                />
                <PrimaryButton
                  label="Review request"
                  icon="arrow-right"
                  onPress={() => setStep("review")}
                />
              </>
            ) : (
              <>
                <SecondaryButton
                  label="Back"
                  onPress={() => setStep("handover")}
                />
                <PrimaryButton
                  label={submitting ? "Submitting..." : "Submit return"}
                  icon="check"
                  disabled={submitting}
                  onPress={() => setConfirmOpen(true)}
                />
              </>
            )}
          </View>
        ) : null}
        <CustomerConfirmationDialog
          visible={confirmOpen}
          title="Submit return request?"
          detail="We will review this request and confirm the next handover step."
          approveLabel={submitting ? "Submitting..." : "Submit request"}
          onDismiss={() => setConfirmOpen(false)}
          onApprove={() => void submit()}
        />
      </View>
    </Screen>
  );
}

function ReturnStateScreen({
  status,
  message,
  onRetry,
}: {
  status: "idle" | "loading" | "success" | "not-found" | "error";
  message?: string;
  onRetry: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  if (status === "loading" || status === "idle")
    return (
      <Screen>
        <View style={{ padding: 20, gap: 16 }}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <ListSkeleton kind="shipment" count={2} />
        </View>
      </Screen>
    );
  const isError = status === "error";
  const title = isError
    ? "Return request could not load"
    : "Shipment not found";
  const detail = isError
    ? message || "Try again when your connection is stable."
    : "Check the shipment reference and try again.";
  return (
    <Screen>
      <View style={styles.unavailable}>
        <View style={styles.stateIcon}>
          <Text style={styles.successIconText}>!</Text>
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
        {isError ? <PrimaryButton label="Try again" onPress={onRetry} /> : null}
      </View>
    </Screen>
  );
}

function SelectionPanel<T extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: { id: T; label: string; detail: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <Card style={styles.panel}>
      <Text style={styles.panelTitle}>{title}</Text>
      <View style={styles.options}>
        {options.map((option) => (
          <TouchableOpacity
            key={option.id}
            accessibilityRole="button"
            accessibilityState={{ selected: value === option.id }}
            accessibilityLabel={option.label}
            activeOpacity={0.74}
            onPress={() => onChange(option.id)}
            style={[
              [styles.option, value === option.id && styles.optionSelected],
              minimumTouchTarget,
            ]}
          >
            <View style={styles.optionCopy}>
              <Text style={styles.optionTitle}>{option.label}</Text>
              <Text style={styles.optionDetail}>{option.detail}</Text>
            </View>
            {value === option.id ? (
              <View style={styles.check}>
                <Text style={styles.checkText}>✓</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        ))}
      </View>
    </Card>
  );
}

function ReviewCard({
  reason,
  handover,
}: {
  reason: (typeof returnReasons)[number];
  handover: (typeof returnHandovers)[number];
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <Card style={styles.panel}>
      <Text style={styles.panelTitle}>Review return</Text>
      <View style={styles.reviewRow}>
        <Text style={styles.reviewLabel}>Reason</Text>
        <Text style={styles.reviewValue}>{reason.label}</Text>
      </View>
      <View style={styles.reviewRow}>
        <Text style={styles.reviewLabel}>Handover</Text>
        <Text style={styles.reviewValue}>{handover.label}</Text>
      </View>
      <Text style={styles.reviewNote}>
        This request is reviewed before a return collection or drop-off is
        confirmed.
      </Text>
    </Card>
  );
}

function SubmittedState({
  requestLabel,
  handover,
  onBack,
}: {
  requestLabel: string;
  handover: ReturnHandover;
  onBack: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const label =
    handover === "courier-pickup"
      ? "Courier pickup requested"
      : "Collection-point return requested";
  return (
    <View style={styles.submitted}>
      <View style={styles.successIcon}>
        <Text style={styles.successIconText}>✓</Text>
      </View>
      <Text style={styles.title}>Return requested</Text>
      <Text style={styles.detail}>
        Your request is submitted for review. The next update will explain the
        handover step.
      </Text>
      <Card style={styles.statusCard}>
        <StatusBadge label="Submitted" tone="info" />
        <Text style={styles.statusTitle}>{label}</Text>
        <Text style={styles.statusDetail}>
          Requested {requestLabel} · Newworld Cargo review pending
        </Text>
      </Card>
      <PrimaryButton
        label="Back to shipment"
        icon="arrow-left"
        onPress={onBack}
      />
    </View>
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
    content: { flexGrow: 1, gap: 20, paddingTop: 24, paddingBottom: 118 },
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
      textAlign: "center",
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
      textAlign: "center",
    },
    shipmentCard: {
      gap: 6,
      padding: 16,
      backgroundColor: nwcColors.surfaceNavyTint,
    },
    shipmentTitle: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: "Poppins_600SemiBold",
    },
    shipmentRoute: {
      color: nwcColors.info,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    panel: { gap: 12, padding: 16 },
    panelTitle: {
      color: nwcColors.foreground,
      fontSize: 18,
      lineHeight: 24,
      fontFamily: "Poppins_600SemiBold",
    },
    options: { gap: 8 },
    option: {
      minHeight: 67,
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: nwcColors.surface,
    },
    optionSelected: {
      backgroundColor: nwcColors.surfaceAccent,
      borderWidth: 1,
      borderColor: nwcColors.primary,
    },
    optionCopy: { flex: 1, gap: 2 },
    optionTitle: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    optionDetail: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 15,
      fontFamily: "Poppins_500Medium",
    },
    check: {
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    checkText: {
      color: nwcColors.primaryInk,
      fontSize: 13,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
    },
    footer: { paddingTop: 10, paddingBottom: 18, flexDirection: "row", gap: 9 },
    reviewRow: {
      minHeight: 42,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: nwcColors.border,
      gap: 2,
    },
    reviewLabel: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_700Bold",
    },
    reviewValue: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    reviewNote: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    submitted: { gap: 15, paddingTop: 24, alignItems: "stretch" },
    successIcon: {
      alignSelf: "flex-start",
      width: 58,
      height: 58,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceRaised,
    },
    stateIcon: {
      width: 58,
      height: 58,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    successIconText: {
      color: nwcColors.success,
      fontSize: 28,
      lineHeight: 34,
      fontFamily: "Poppins_600SemiBold",
    },
    statusCard: { gap: 7, padding: 16 },
    statusTitle: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: "Poppins_600SemiBold",
    },
    statusDetail: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    unavailable: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 28,
      backgroundColor: nwcColors.background,
    },
  });
