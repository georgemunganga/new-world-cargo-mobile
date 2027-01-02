import { VehicleArt } from "../../components/vehicle-art";
import { DeliveryPayment } from "../../components/delivery-payment";
import { SkeletonGroup, Skeleton } from "@/src/shared/ui/skeleton";
import { Image } from "react-native";
import { useState, type ComponentProps } from "react";
import { useIsFocused } from "@react-navigation/native";
import {
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { bookingIssues } from "@/src/domain/booking/booking-validation";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { Screen, PrimaryButton, IconButton } from "@/src/shared/ui/nwc-ui";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { useBookingDraft } from "../../state/booking-draft";
import { useReviewedBookingQuote } from "../../hooks/use-reviewed-booking-quote";
import { useSubmitBooking } from "../../hooks/use-submit-booking";
import { PickupScheduleControl } from "../../components/pickup-schedule-control";
import { LocalOrderEditor } from "../../components/local-order-editor";
import { localEstimateLabel } from "../../local-estimate";
import { localStopLabel } from "../../local-stop-label";
import { vehicleLabels } from "../../local-vehicle";
import { initialEditor, issueField, type OrderField } from "../../local-order";

export default function LocalDeliveryReviewScreen() {
  const colors = useNwcColors();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const [editor, setEditor] = useState<OrderField | undefined>(() =>
    initialEditor(edit),
  );
  const { localDraft, updateLocalDraft, setBookingStep } = useBookingDraft();
  const focused = useIsFocused();
  const submission = useSubmitBooking();
  // Keep controls locked until the confirmation route replaces this screen.
  const submitting = submission.busy;
  const issues = bookingIssues("local", localDraft);
  const detailsComplete = issues.length === 0;
  const missing = issues.length ? issueField(issues[0]) : undefined;
  const pricing = useReviewedBookingQuote(
    "local",
    localDraft,
    updateLocalDraft,
    focused &&
      !issues.some((i) => i.section === "route" || i.section === "schedule"),
  );
  const quote = localDraft.quote;
  const manual =
    quote?.breakdown?.pricingStatus === "pending_operations_pricing";
  const unavailable =
    !pricing.loading &&
    !pricing.error &&
    localDraft.schedule !== "scheduled" &&
    quote?.breakdown?.courierAvailability === "unavailable";
  const estimate = manual && quote ? localEstimateLabel(quote) : undefined;
  const amount = !pricing.loading && !pricing.error && quote
    ? manual ? estimate?.replace(/^Est\. /, "") : quote.formattedTotal
    : undefined;
  const changeRoute = (stop?: "from" | "to") => {
    setBookingStep("route");
    router.push({
      pathname: "/local-delivery/route",
      params: { fromReview: "1", ...(stop ? { stop } : {}) },
    } as Href);
  };
  const submit = async () => {
    if (!detailsComplete || !pricing.confirmable()) return;
    const result = await submission.submit(
      "local",
      localDraft,
      pricing.refresh,
    );
    if (result)
      router.replace({
        pathname: "/local-delivery/confirmation",
        params: {
          shipmentId: result.id,
          reference: result.reference,
          ...(result.confirmationCode
            ? { confirmationCode: result.confirmationCode }
            : {}),
        },
      } as never);
  };

  const action = missing
    ? {
        sender: "Add sender",
        receiver: "Add recipient",
        cargo: "Add parcel",
        instructions: "Edit instructions",
        route: "Edit route",
        schedule: "Check pickup time",
      }[missing]
    : pricing.error
      ? "Retry price"
      : manual && !estimate
        ? "Request a quote"
        : unavailable
        ? "Request when available"
        : "Confirm delivery request";
  const handleAction = () => {
    if (missing === "route") return changeRoute();
    if (missing === "schedule") return;
    if (missing) return setEditor(missing);
    if (pricing.error) return pricing.refresh();
    return submit();
  };
  const row = (
    label: string,
    value: string,
    icon: ComponentProps<typeof AppIcon>["name"],
    press: () => void,
    accent = false,
  ) => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label + ", " + value}
      disabled={submitting}
      onPress={press}
      style={styles.row}
    >
      {label === "Vehicle" && localDraft.vehicle ? (
        <VehicleArt small vehicle={localDraft.vehicle} />
      ) : label === "Parcel" ? (
        <Image
          source={require("@/assets/images/services/cargo-parcel-transparent.png")}
          resizeMode="contain"
          style={{ width: 46, height: 38 }}
        />
      ) : (
        <View
          style={[styles.icon, accent && { backgroundColor: colors.primary }]}
        >
          <AppIcon
            name={icon}
            size={20}
            color={accent ? colors.primaryInk : colors.foreground}
          />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>
          {label}
          {label === "Parcel" && attachmentCount > 0
            ? "  \u00b7  " +
              attachmentCount +
              (attachmentCount === 1 ? " attachment" : " attachments")
            : ""}
        </Text>
        <Text style={styles.value} numberOfLines={2}>
          {value}
        </Text>
      </View>
      <AppIcon name="chevron-right" color={colors.muted} size={20} />
    </TouchableOpacity>
  );
  const contact = (field: "sender" | "receiver", label: string) => {
    const person = localDraft[field];
    const detail = [person?.name, person?.phone].filter(Boolean).join("  ");
    return (
      <TouchableOpacity
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel={label + ", " + (detail || "Add contact")}
        onPress={() => setEditor(field)}
        style={styles.contact}
      >
        <Text style={styles.label}>{label}</Text>
        <Text numberOfLines={2} style={styles.contactValue}>
          {detail || "Add contact"}
        </Text>
        <AppIcon name="chevron-right" color={colors.muted} size={18} />
      </TouchableOpacity>
    );
  };
  const attachmentCount =
    (localDraft.cargoPhotos?.length ?? 0) +
    Number(Boolean(localDraft.supportingDocument));
  const cargo = localDraft.cargoItems
    ?.map((item) => item.name + " \u00d7 " + item.quantity)
    .join(", ");
  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          label="Go back"
          icon="arrow-left"
          onPress={() => {
            if (!submitting) router.back();
          }}
        />
        <Text style={styles.title} accessibilityRole="header">
          Local delivery
        </Text>
      </View>
      {/* Lock the native scroll view directly. A layout-only wrapper changing
          pointerEvents makes Android Fabric reparent the cards during submit. */}
      <ScrollView
        pointerEvents={submitting ? "none" : "auto"}
        removeClippedSubviews={false}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {row(
            "Pickup",
            localStopLabel(localDraft.pickup) || "Choose pickup",
            "circle-outline",
            () => changeRoute("from"),
          )}
          {contact("sender", "Sender")}
          <View style={styles.line} />
          {row(
            "Destination",
            localStopLabel(localDraft.destination) || "Choose destination",
            "map-marker",
            () => changeRoute("to"),
            true,
          )}
          {contact("receiver", "Recipient")}
        </View>
        <View style={styles.card}>
          {row(
            "Parcel",
            cargo || "What are you sending?",
            "package-variant-closed",
            () => setEditor("cargo"),
          )}
          <View style={styles.line} />
          {row(
            "Vehicle",
            localDraft.vehicle
              ? vehicleLabels[localDraft.vehicle]
              : "Choose vehicle",
            localDraft.vehicle === "scooter" ? "bike-fast" : "truck-outline",
            () => changeRoute(),
          )}
          <View style={styles.line} />
          {row(
            "Delivery instructions",
            localDraft.deliveryInstructions || "Add a note (optional)",
            "note-text-outline",
            () => setEditor("instructions"),
          )}
        </View>
        {unavailable && (
          <View style={[styles.card, { paddingVertical: 14, gap: 6 }]}>
            <Text accessibilityLiveRegion="polite" style={styles.value}>
              No couriers available right now
            </Text>
            <Text style={styles.note}>
              Pickup may be delayed. Schedule a time below or check again.
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={pricing.refresh}
              style={{
                minHeight: 44,
                justifyContent: "center",
                alignSelf: "flex-start",
                paddingHorizontal: 16,
                backgroundColor: colors.homeCard,
                borderRadius: 24,
              }}
            >
              <Text style={styles.value}>Check again</Text>
            </TouchableOpacity>
          </View>
        )}
        <PickupScheduleControl
          value={
            localDraft.schedule === "scheduled"
              ? localDraft.scheduledAt
              : undefined
          }
          onChange={(scheduledAt) =>
            updateLocalDraft({
              schedule: scheduledAt ? "scheduled" : "as_soon_as_possible",
              scheduledAt,
              quote: undefined,
            })
          }
        />
        {missing === "schedule" && (
          <Text style={styles.error} accessibilityRole="alert">
            {issues[0].message}
          </Text>
        )}
        {detailsComplete && (
          <Text style={styles.note}>
            By confirming, you agree that the cargo is permitted for local
            transport and the details are accurate.
          </Text>
        )}
      </ScrollView>
      <View
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}
      >
        {(submission.errorMessage || pricing.error) && (
          <Text style={styles.error} accessibilityRole="alert">
            {submission.errorMessage || pricing.error}
          </Text>
        )}
        <View style={styles.priceLine}>
          <Text style={[styles.note, { flexShrink: 1 }]}>
            {manual ? "Pay when invoiced" : "Delivery price"}
          </Text>
          {pricing.loading ? (
            <SkeletonGroup label="Updating price">
              <Skeleton style={{ height: 32, width: 126, borderRadius: 9 }} />
            </SkeletonGroup>
          ) : amount ? (
            <View
              accessible
              accessibilityLabel={estimate ? "Estimated price " + amount : amount}
              accessibilityLiveRegion="polite"
              style={styles.priceValue}
            >
              {estimate && <Text style={styles.estimateLabel}>Est.</Text>}
              <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
                {amount}
              </Text>
            </View>
          ) : (
            <Text accessibilityLiveRegion="polite" style={styles.priceStatus}>
              {pricing.error ? "Price unavailable" : "Price pending"}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          <DeliveryPayment disabled={submitting} />
          <View style={{ flex: 1 }}>
            <PrimaryButton
              label={action}
              disabled={
                submitting ||
                missing === "schedule" ||
                (!missing && pricing.loading)
              }
              loading={submitting}
              onPress={handleAction}
            />
          </View>
        </View>
      </View>
      {editor && (
        <LocalOrderEditor
          field={editor}
          draft={localDraft}
          onClose={() => setEditor(undefined)}
          onSave={(patch) => {
            updateLocalDraft(patch);
            setEditor(undefined);
          }}
        />
      )}
    </Screen>
  );
}
const makeStyles = (c: NwcPalette) =>
  StyleSheet.create({
    header: {
      flexDirection: "row",
      gap: 12,
      paddingVertical: 10,
      paddingHorizontal: 16,
      alignItems: "center",
    },
    title: { fontSize: 22, fontFamily: "Poppins_700Bold", color: c.foreground },
    list: { paddingHorizontal: 16, paddingBottom: 20, gap: 12 },
    card: {
      backgroundColor: c.surfaceElevated,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 14,
      paddingVertical: 5,
    },
    row: {
      flexDirection: "row",
      gap: 12,
      minHeight: 66,
      alignItems: "center",
      paddingVertical: 8,
    },
    icon: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surfaceRaised,
    },
    line: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.border,
      marginLeft: 50,
    },
    label: { fontSize: 12, fontFamily: "Poppins_500Medium", color: c.muted },
    value: {
      fontSize: 15,
      fontFamily: "Poppins_600SemiBold",
      color: c.foreground,
    },
    contact: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 46,
      paddingBottom: 5,
      gap: 8,
      marginLeft: 50,
    },
    contactValue: {
      flex: 1,
      textAlign: "right",
      fontFamily: "Poppins_600SemiBold",
      fontSize: 12,
      color: c.foreground,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopWidth: 1,
      borderColor: c.border,
      gap: 10,
    },
    priceLine: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      minHeight: 42,
    },
    priceValue: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "flex-end",
      maxWidth: "66%",
      gap: 6,
    },
    estimateLabel: {
      fontSize: 14,
      fontFamily: "Poppins_600SemiBold",
      color: c.muted,
    },
    priceStatus: {
      fontSize: 14,
      textAlign: "right",
      flexShrink: 1,
      fontFamily: "Poppins_600SemiBold",
      color: c.foreground,
    },
    amount: {
      flexShrink: 1,
      textAlign: "right",
      fontSize: 30,
      letterSpacing: -0.7,
      fontFamily: "Poppins_800ExtraBold",
      color: c.foreground,
    },
    note: {
      fontSize: 12,
      lineHeight: 18,
      color: c.muted,
      fontFamily: "Poppins_500Medium",
    },
    error: { color: c.error, fontSize: 13 },
  });
