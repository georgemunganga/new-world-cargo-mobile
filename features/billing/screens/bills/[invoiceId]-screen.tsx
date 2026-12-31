import { minimumTouchTarget } from "@/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { InvoiceSkeleton } from "@/ui/skeleton";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";

import { AppIcon } from "@/ui/app-icon";
import { IconButton, PrimaryButton, Screen, StatusBadge } from "@/ui/nwc-ui";
import {
  invoiceReminderLabel,
  isInvoiceOverdue,
  invoiceStatusPresentation,
  isInvoicePayable,
} from "@/lib/domain/billing";

import { useCustomerBillingAccount } from "@/stores/customer-billing-account";
import { useSupportCases } from "@/lib/use-cases/use-support-cases";
import { exportInvoice, exportReceipt } from "@/lib/customer-document-export";
import { useAppToast } from "@/ui/app-toast";

export default function InvoiceDetailScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { invoiceId } = useLocalSearchParams<{ invoiceId: string }>();
  const toast = useAppToast();
  const {
    billingLoading,
    billingError,
    refreshBilling,
    invoices,
    selectInvoice,
    reminders,
    toggleInvoiceReminder,
    submitInvoiceDispute,
    actionError,
  } = useCustomerBillingAccount();
  const { createCase } = useSupportCases();
  const invoice = invoices.find((item) => item.id === invoiceId);
  if (!invoice)
    return (
      <Screen>
        <View style={{ padding: 20, gap: 16 }}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          {billingLoading ? (
            <InvoiceSkeleton />
          ) : (
            <>
              <Text>{billingError || "Invoice not found."}</Text>
              <PrimaryButton label="Retry" onPress={refreshBilling} />
            </>
          )}
        </View>
      </Screen>
    );
  const reminderOn = Boolean(reminders[invoice.id]);
  const statusPresentation = invoiceStatusPresentation(invoice.status);
  const payable = isInvoicePayable(invoice.status);
  const pay = () => {
    selectInvoice(invoice.id);
    router.push("/bills/payment" as Href);
  };
  const documentAction = (kind: "invoice" | "receipt") => {
    const request =
      kind === "invoice" ? exportInvoice(invoice) : exportReceipt(invoice);
    void request.then((result) =>
      result.status === "downloaded"
        ? toast.success(`${result.filename} was downloaded.`)
        : toast.error(
            "The official document could not be downloaded. Please try again.",
          ),
    );
  };
  const requestChargeReview = () => {
    submitInvoiceDispute(invoice.id);
    void createCase({
      topic: "Charge review",
      detail: `${invoice.reference} · ${invoice.shipmentLabel}`,
      invoiceReference: invoice.reference,
      shipmentReference: invoice.reference,
    });
    router.push("/support" as Href);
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
          <Text style={styles.headerTitle}>Invoice</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{invoice.reference}</Text>
          </View>
          {actionError ? (
            <Text accessibilityRole="alert" style={styles.reminderDetail}>
              {actionError}
            </Text>
          ) : null}
          <View style={styles.summary}>
            <View style={styles.summaryHead}>
              <View style={styles.summaryIcon}>
                <AppIcon
                  name="package-variant-closed"
                  size={21}
                  color={nwcColors.primaryInk}
                />
              </View>
              <View style={styles.summaryCopy}>
                <Text style={styles.summaryTitle}>{invoice.shipmentLabel}</Text>
                <Text style={styles.summaryRoute}>{invoice.route}</Text>
              </View>
              <StatusBadge
                label={statusPresentation.label}
                tone={statusPresentation.tone}
              />
            </View>
            <View style={styles.dates}>
              <DateCell label="Issued" value={invoice.issuedAt} />
              {invoice.status === "paid" ? (
                <DateCell label="Paid on" value={invoice.paidAt ?? "Confirmed"} />
              ) : payable ? (
                <DateCell
                  label={isInvoiceOverdue(invoice.status) ? "Overdue since" : "Due on"}
                  value={invoice.dueAt ?? "To confirm"}
                />
              ) : (
                <DateCell label="Status" value={statusPresentation.label} />
              )}
            </View>
          </View>
          {payable ? (
            <TouchableOpacity
              accessibilityRole="switch"
              accessibilityState={{ checked: reminderOn }}
              accessibilityLabel="Invoice due-date reminder"
              activeOpacity={0.74}
              onPress={() => toggleInvoiceReminder(invoice.id)}
              style={[
                [styles.reminderCard, reminderOn && styles.reminderCardOn],
                minimumTouchTarget,
              ]}
            >
              <View style={styles.reminderIcon}>
                <AppIcon
                  name="bell-outline"
                  size={20}
                  color={nwcColors.primaryInk}
                />
              </View>
              <View style={styles.reminderCopy}>
                <Text style={styles.reminderTitle}>
                  {reminderOn
                    ? isInvoiceOverdue(invoice.status)
                      ? "Overdue reminder is on"
                      : "Due reminder is on"
                    : isInvoiceOverdue(invoice.status)
                      ? "Get an overdue reminder"
                      : "Get a due reminder"}
                </Text>
                <Text style={styles.reminderDetail}>
                  {reminderOn
                    ? `${invoiceReminderLabel(invoice)} · notification`
                    : "Turn this on for a payment reminder."}
                </Text>
              </View>
              <View
                style={[
                  styles.reminderToggle,
                  reminderOn && styles.reminderToggleOn,
                ]}
              >
                <View
                  style={[
                    styles.reminderThumb,
                    reminderOn && styles.reminderThumbOn,
                  ]}
                />
              </View>
            </TouchableOpacity>
          ) : null}
          <View style={styles.charges}>
            <Text style={styles.chargesLabel}>Charges</Text>
            {invoice.lineItems.map((item) => (
              <View key={item.label} style={styles.chargeRow}>
                <View style={styles.chargeCopy}>
                  <Text style={styles.chargeTitle}>{item.label}</Text>
                  {item.detail ? (
                    <Text style={styles.chargeDetail}>{item.detail}</Text>
                  ) : null}
                </View>
                <Text style={styles.chargeAmount}>{item.amount}</Text>
              </View>
            ))}
            <View style={styles.total}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalAmount}>{invoice.amount}</Text>
            </View>
          </View>
          <View
            style={[
              styles.context,
              invoice.status === "paid" || !payable
                ? styles.contextPaid
                : styles.contextDue,
            ]}
          >
            <AppIcon
              name={
                invoice.status === "paid"
                  ? "check-circle-outline"
                  : invoice.status === "disputed"
                    ? "message-question-outline"
                    : !payable
                      ? "information-outline"
                  : "alert-circle-outline"
              }
              size={19}
              color={
                invoice.status === "paid"
                  ? nwcColors.success
                  : invoice.status === "disputed"
                    ? nwcColors.info
                    : !payable
                      ? nwcColors.muted
                      : nwcColors.warning
              }
            />
            <View style={styles.contextCopy}>
              <Text style={styles.contextTitle}>
                {statusPresentation.contextTitle}
              </Text>
              <Text style={styles.contextDetail}>
                {invoice.status === "paid"
                  ? `${invoice.paymentMethod ?? "Payment"}. Your receipt is ready for your records.`
                  : statusPresentation.contextDetail}
              </Text>
            </View>
          </View>
          {invoice.resolution ? (
            <ResolutionTimeline
              title={invoice.resolution.title}
              detail={invoice.resolution.detail}
              events={invoice.resolution.events}
              kind={invoice.resolution.kind}
            />
          ) : null}
          <View style={styles.documentActions}>
            <DocumentAction
              label="Invoice"
              icon="file-document-outline"
              onPress={() => documentAction("invoice")}
            />
            {invoice.status === "paid" ? (
              <DocumentAction
                label="Receipt"
                icon="download-outline"
                onPress={() => documentAction("receipt")}
              />
            ) : null}
          </View>
          {payable ? (
            <View style={styles.bottomActions}>
              <PrimaryButton
                label={`Pay ${invoice.amount}`}
                icon="arrow-right"
                onPress={pay}
              />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Ask about this charge"
                onPress={requestChargeReview}
                activeOpacity={0.74}
                style={[styles.disputeAction, minimumTouchTarget]}
              >
                <AppIcon
                  name="message-question-outline"
                  size={18}
                  color={nwcColors.foreground}
                />
                <Text style={styles.disputeActionText}>
                  Ask about this charge
                </Text>
              </TouchableOpacity>
            </View>
          ) : invoice.status === "paid" ? (
            <PrimaryButton
              label="View receipt"
              icon="receipt-text-outline"
              onPress={() => router.push("/bills/receipt" as Href)}
            />
          ) : null}
        </ScrollView>
      </View>
    </Screen>
  );
}

function DateCell({ label, value }: { label: string; value: string }) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <View style={styles.dateCell}>
      <Text style={styles.dateLabel}>{label}</Text>
      <Text style={styles.dateValue}>{value}</Text>
    </View>
  );
}
function DocumentAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: Parameters<typeof AppIcon>[0]["name"];
  onPress: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Download or share ${label.toLowerCase()}`}
      onPress={onPress}
      activeOpacity={0.74}
      style={[styles.documentAction, minimumTouchTarget]}
    >
      <AppIcon name={icon} size={19} color={nwcColors.foreground} />
      <Text style={styles.documentText}>{label}</Text>
      <AppIcon name="share-variant-outline" size={17} color={nwcColors.muted} />
    </TouchableOpacity>
  );
}
function ResolutionTimeline({
  title,
  detail,
  events,
  kind,
}: {
  title: string;
  detail: string;
  events: { label: string; detail: string; time: string; complete: boolean }[];
  kind: "refund" | "dispute";
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <View style={styles.timeline}>
      <View style={styles.timelineHeader}>
        <View
          style={[
            styles.timelineIcon,
            kind === "refund" && styles.timelineIconRefund,
          ]}
        >
          <AppIcon
            name={
              kind === "refund" ? "cash-refund" : "message-question-outline"
            }
            size={20}
            color={kind === "refund" ? nwcColors.success : nwcColors.primaryInk}
          />
        </View>
        <View style={styles.timelineCopy}>
          <Text style={styles.timelineTitle}>{title}</Text>
          <Text style={styles.timelineDetail}>{detail}</Text>
        </View>
      </View>
      <View style={styles.timelineEvents}>
        {events.map((event, index) => (
          <View key={event.label} style={styles.timelineEvent}>
            <View style={styles.timelineRail}>
              <View
                style={[
                  styles.timelineDot,
                  event.complete && styles.timelineDotComplete,
                ]}
              >
                {event.complete ? (
                  <AppIcon name="check" size={11} color={nwcColors.white} />
                ) : null}
              </View>
              {index !== events.length - 1 ? (
                <View style={styles.timelineLine} />
              ) : null}
            </View>
            <View style={styles.timelineEventCopy}>
              <Text style={styles.timelineEventTitle}>{event.label}</Text>
              <Text style={styles.timelineEventDetail}>{event.detail}</Text>
              <Text style={styles.timelineTime}>{event.time}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: nwcColors.background,
      paddingHorizontal: 20,
      paddingTop: 16,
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
    content: { paddingTop: 22, paddingBottom: 48, gap: 20 },
    titleBlock: { gap: 3 },
    eyebrow: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_700Bold",
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    title: {
      color: nwcColors.foreground,
      fontSize: 29,
      lineHeight: 37,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: -0.5,
    },
    summary: {
      gap: 14,
      padding: 15,
      borderRadius: 23,
      backgroundColor: nwcColors.surfaceRaised,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    summaryHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
    summaryIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    summaryCopy: { flex: 1, gap: 2 },
    summaryTitle: {
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    summaryRoute: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    dates: {
      flexDirection: "row",
      gap: 18,
      paddingTop: 13,
      borderTopWidth: 1,
      borderTopColor: nwcColors.border,
    },
    dateCell: { flex: 1, gap: 2 },
    dateLabel: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    dateValue: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    reminderCard: {
      minHeight: 66,
      borderRadius: 19,
      padding: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      backgroundColor: nwcColors.surface,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    reminderCardOn: {
      backgroundColor: nwcColors.surfaceRaised,
      borderColor: nwcColors.border,
    },
    reminderIcon: {
      width: 37,
      height: 37,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    reminderCopy: { flex: 1, gap: 1 },
    reminderTitle: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    reminderDetail: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_500Medium",
    },
    reminderToggle: {
      width: 37,
      height: 23,
      padding: 3,
      borderRadius: 12,
      backgroundColor: nwcColors.tintCAD4D8,
      justifyContent: "center",
    },
    reminderToggleOn: {
      alignItems: "flex-end",
      backgroundColor: nwcColors.brandNavy,
    },
    reminderThumb: {
      width: 17,
      height: 17,
      borderRadius: 9,
      backgroundColor: nwcColors.surfaceElevated,
    },
    reminderThumbOn: { backgroundColor: nwcColors.primary },
    charges: {
      gap: 0,
      padding: 15,
      borderRadius: 23,
      backgroundColor: nwcColors.surface,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    chargesLabel: {
      marginBottom: 4,
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_700Bold",
      textTransform: "uppercase",
      letterSpacing: 0.55,
    },
    chargeRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 15,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: nwcColors.border,
    },
    chargeCopy: { flex: 1, gap: 2 },
    chargeTitle: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_700Bold",
    },
    chargeDetail: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_500Medium",
    },
    chargeAmount: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    total: {
      marginTop: 2,
      paddingTop: 13,
      borderTopWidth: 1.5,
      borderTopColor: nwcColors.border,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    totalLabel: {
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    totalAmount: {
      color: nwcColors.foreground,
      fontSize: 21,
      lineHeight: 27,
      fontFamily: "Poppins_600SemiBold",
    },
    context: {
      padding: 14,
      borderRadius: 19,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 9,
    },
    contextDue: { backgroundColor: nwcColors.surfaceRaised },
    contextPaid: { backgroundColor: nwcColors.surfaceRaised },
    contextCopy: { flex: 1, gap: 2 },
    contextTitle: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    contextDetail: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    timeline: {
      gap: 13,
      padding: 14,
      borderRadius: 21,
      backgroundColor: nwcColors.surfaceRaised,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    timelineHeader: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
    timelineIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceRaised,
    },
    timelineIconRefund: { backgroundColor: nwcColors.surfaceRaised },
    timelineCopy: { flex: 1, gap: 2 },
    timelineTitle: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    timelineDetail: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 15,
      fontFamily: "Poppins_500Medium",
    },
    timelineEvents: { gap: 1 },
    timelineEvent: { flexDirection: "row", gap: 9 },
    timelineRail: { width: 19, alignItems: "center" },
    timelineDot: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.tintCFDADF,
      borderWidth: 2,
      borderColor: nwcColors.white,
    },
    timelineDotComplete: { backgroundColor: nwcColors.success },
    timelineLine: {
      width: 2,
      height: 37,
      backgroundColor: nwcColors.surfaceRaised,
    },
    timelineEventCopy: { flex: 1, paddingBottom: 10, gap: 1 },
    timelineEventTitle: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_700Bold",
    },
    timelineEventDetail: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_500Medium",
    },
    timelineTime: {
      marginTop: 2,
      color: nwcColors.muted,
      fontSize: 9,
      lineHeight: 13,
      fontFamily: "Poppins_600SemiBold",
    },
    documentActions: { flexDirection: "row", gap: 9 },
    documentAction: {
      flex: 1,
      minHeight: 48,
      borderRadius: 16,
      paddingHorizontal: 11,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      backgroundColor: nwcColors.surface,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    documentText: {
      flex: 1,
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    bottomActions: { gap: 9 },
    disputeAction: {
      minHeight: 44,
      borderRadius: 15,
      paddingHorizontal: 13,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      backgroundColor: nwcColors.surfaceRaised,
    },
    disputeActionText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
  });
