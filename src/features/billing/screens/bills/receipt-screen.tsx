import { billingDate } from "@/src/domain/billing";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { InvoiceSkeleton } from "@/src/shared/ui/skeleton";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, useLocalSearchParams } from "expo-router";
import { AppIcon } from "@/src/shared/ui/app-icon";
import {
  Card,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StatusBadge,
} from "@/src/shared/ui/nwc-ui";
import { exportReceipt } from "@/src/infrastructure/device/customer-document-export";

import { useCustomerBillingAccount } from "@/src/features/billing/state/customer-billing-account";
import { useAppToast } from "@/src/shared/ui/app-toast";

export default function ReceiptScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const toast = useAppToast();
  const {
    billingLoading,
    billingError,
    refreshBilling,
    invoices,
    lastPaidInvoiceId,
    selectedInvoice,
  } = useCustomerBillingAccount();
  const {invoiceId, shipmentId}=useLocalSearchParams<{invoiceId?:string;shipmentId?:string}>();
  const fromShipment=typeof shipmentId==="string" && /^[1-9]\d*$/.test(shipmentId);
  const invoice = invoiceId ? invoices.find(item=>item.id===invoiceId) :
    invoices.find((item) => item.id === lastPaidInvoiceId) ??
    selectedInvoice ??
    invoices.find((item) => item.status === "paid");
  if (!invoice || invoice.status !== "paid")
    return (
      <Screen>
        <View style={{ padding: 20, gap: 20 }}>
          {billingLoading ? (
            <InvoiceSkeleton />
          ) : (
            <>
              <Text>
                {billingError ||
                  "No paid receipt is available for this invoice."}
              </Text>
              <PrimaryButton
                label="View bills"
                onPress={() => {
                  refreshBilling();
                  router.replace("/bills");
                }}
              />
            </>
          )}
        </View>
      </Screen>
    );
  const downloadReceipt = () => {
    void exportReceipt(invoice).then((result) =>
      result.status === "downloaded"
        ? toast.success(`${result.filename} was downloaded.`)
        : toast.warning("Could not download the receipt. Please try again."),
    );
  };
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <AppIcon name="check" size={34} color={nwcColors.primaryInk} />
          </View>
          <Text style={styles.title}>Payment received</Text>
        </View>
        <Card style={styles.receipt}>
          <View style={styles.receiptTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.reference}>{invoice.reference}</Text>
              <Text style={styles.description}>{invoice.description}</Text>
            </View>
            <StatusBadge
              label="Paid"
              tone="success"
              icon="check-circle-outline"
            />
          </View>
          <ReceiptRow label="Amount" value={invoice.amount} emphasis />
          <ReceiptRow
            label="Payment method"
            value={invoice.paymentMethod ?? "Recorded payment"}
          />
          {invoice.shipmentReference !== invoice.reference && (
            <ReceiptRow label="Shipment" value={invoice.shipmentReference} />
          )}
          {!!billingDate(invoice.paidAt) && (
            <ReceiptRow label="Paid on" value={billingDate(invoice.paidAt)} />
          )}
        </Card>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Download receipt"
          onPress={downloadReceipt}
          activeOpacity={0.74}
          style={[styles.documentAction, minimumTouchTarget]}
        >
          <AppIcon
            name="share-variant-outline"
            size={19}
            color={nwcColors.foreground}
          />
          <Text style={styles.documentText}>Download receipt</Text>
        </TouchableOpacity>
        <View style={styles.actions}>
          <PrimaryButton
            label={fromShipment?"Back to tracking":"Back to Bills"}
            icon="receipt-text-outline"
            onPress={() => fromShipment?router.replace({pathname:"/tracking/[shipmentId]",params:{shipmentId:shipmentId!}}):router.replace("/bills")}
          />
          <SecondaryButton
            label="Receipt history"
            onPress={() => router.replace("/bills/receipts")}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

function ReceiptRow({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, emphasis && styles.rowValueEmphasis]}>
        {value}
      </Text>
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: {
      flexGrow: 1,
      paddingVertical: 24,
      backgroundColor: nwcColors.background,
      paddingHorizontal: 24,
      justifyContent: "center",
      gap: 27,
    },
    hero: { alignItems: "center", gap: 7 },
    heroIcon: {
      width: 74,
      height: 74,
      borderRadius: 27,
      backgroundColor: nwcColors.primary,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 5,
    },
    eyebrow: {
      color: nwcColors.success,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: 0.7,
      textTransform: "uppercase",
    },
    title: {
      color: nwcColors.foreground,
      fontSize: 28,
      lineHeight: 36,
      fontFamily: "Poppins_600SemiBold",
      textAlign: "center",
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: "Poppins_500Medium",
      textAlign: "center",
    },
    receipt: { paddingVertical: 4 },
    receiptTop: {
      paddingVertical: 12,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 12,
    },
    reference: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: 0.6,
    },
    description: {
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 21,
      fontFamily: "Poppins_600SemiBold",
      marginTop: 3,
    },
    row: {
      paddingVertical: 13,
      borderTopWidth: 1,
      borderTopColor: nwcColors.border,
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 16,
    },
    rowLabel: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    rowValue: {
      flexShrink: 1,
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_700Bold",
      textAlign: "right",
    },
    rowValueEmphasis: {
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 21,
      fontFamily: "Poppins_600SemiBold",
    },
    documentAction: {
      minHeight: 48,
      borderRadius: buttonRadius,
      paddingHorizontal: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: nwcColors.surfaceRaised,
    },
    documentText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    actions: { gap: 10 },
  });
