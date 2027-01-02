import { invoiceCheckoutState } from "@/src/domain/shipment-payment";
import { repositories } from "@/src/infrastructure/repositories";
import { RoundCheck } from "@/src/shared/ui/round-check";
import { useState, useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { featureFlags } from "@/src/infrastructure/config/feature-flags";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { MobileMoneyFields } from "@/src/features/billing/components/mobile-money-fields";
import { isValidMobileMoneyPhone } from "@/src/domain/auth/auth-flow";
import { InvoiceSkeleton } from "@/src/shared/ui/skeleton";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { AppIcon } from "@/src/shared/ui/app-icon";
import {
  Card,
  IconButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StatusBadge,
} from "@/src/shared/ui/nwc-ui";
import {
  canPayWithMockWallet,
  formatMockKwacha,
  paymentMethodLabel,
} from "@/src/infrastructure/demo/fixtures/mock-billing";

import { useCustomerBillingAccount } from "@/src/features/billing/state/customer-billing-account";

export default function PaymentScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const {
    billingLoading,
    billingError,
    refreshBilling,
    selectedInvoice,
    setPaymentState,
    selectedPaymentMethod,
    setSelectedPaymentMethod,
    walletBalance,
    mobileMoney,
    setMobileMoney,
    confirmSelectedInvoicePayment,
    hasInvoiceAttempt,
  } = useCustomerBillingAccount();
  const { invoiceId: requested, shipmentId } = useLocalSearchParams<{
    invoiceId?: string;
    shipmentId?: string;
  }>();
  const invoice =
    (requested && selectedInvoice?.id !== requested) ||
    selectedInvoice?.status === "paid"
      ? undefined
      : selectedInvoice;
  const method = selectedPaymentMethod;
  const live = featureFlags.useLaravelBillingActions;
  const invoiceId = invoice?.id;
  const currency = invoice?.currencyCode;
  const amount = invoice?.amountValue ?? 0;
  const invoiceKey = JSON.stringify([invoiceId, currency, amount]);
  const [retry, setRetry] = useState(0);
  const [lookup, setLookup] = useState<{
    id: string;
    existing: boolean;
    unavailable?: boolean;
    branch?: boolean;
  }>();
  useFocusEffect(
    useCallback(() => {
      if (!live || !invoiceId) return;
      let current = true;
      setLookup(undefined);
      async function check(id: string) {
        if (currency !== "ZMW") return { branch: true, existing: false };
        if (await hasInvoiceAttempt(id)) return { existing: true };
        if (!current || !repositories.billing.reviewInvoice) throw Error();
        const review = await repositories.billing.reviewInvoice(id);
        const state = invoiceCheckoutState(id, currency, amount, review);
        return {
          existing: false,
          branch: state === "branch",
          unavailable: state === "unavailable",
        };
      }
      void check(invoiceId).then(
        (result) => {
          if (current) setLookup({ id: invoiceKey, ...result });
        },
        () => {
          if (current)
            setLookup({ id: invoiceKey, existing: false, unavailable: true });
        },
      );
      return () => {
        current = false;
      };
    }, [
      invoiceId,
      live,
      retry,
      hasInvoiceAttempt,
      currency,
      amount,
      invoiceKey,
    ]),
  );
  const checking = live && lookup?.id !== invoiceKey;
  const resume = live && !!lookup?.existing && !checking;
  const unavailable =
    live &&
    (invoice?.currencyCode !== "ZMW" ||
      !/^\+260[79]\d{8}$/.test(mobileMoney.phone));
  const beginPayment = () => {
    if (checking || lookup?.branch) return;
    if (lookup?.unavailable) {
      setRetry((n) => n + 1);
      return;
    }
    if (resume) {
      setPaymentState("pending");
      confirmSelectedInvoicePayment(true);
      router.push({
        pathname: "/bills/payment-status",
        params: { invoiceId, ...(shipmentId ? { shipmentId } : {}) },
      } as Href);
      return;
    }
    if (
      unavailable ||
      method === "card" ||
      (method === "mobile" && !isValidMobileMoneyPhone(mobileMoney.phone))
    )
      return;
    setPaymentState("pending");
    confirmSelectedInvoicePayment();
    router.push({
      pathname: "/bills/payment-status",
      params: { invoiceId, ...(shipmentId ? { shipmentId } : {}) },
    } as Href);
  };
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
              <Text>{billingError || "Select an invoice to continue."}</Text>
              <PrimaryButton
                label="View bills"
                onPress={() => {
                  refreshBilling();
                  router.replace("/bills" as Href);
                }}
              />
            </>
          )}
        </View>
      </Screen>
    );
  const walletAvailable = canPayWithMockWallet(walletBalance, invoice);
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <Text style={styles.headerTitle}>Payment</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{invoice.amount}</Text>
            <Text style={styles.detail}>{invoice.description}</Text>
          </View>
          <Card style={styles.invoice}>
            <View style={styles.invoiceTop}>
              <Text style={styles.invoiceReference}>{invoice.reference}</Text>
              <StatusBadge label="Due" tone="warning" />
            </View>
            <Text
              style={styles.shipment}
            >{`For shipment ${invoice.shipmentReference}`}</Text>
          </Card>
          {live && (checking || lookup?.branch || lookup?.unavailable) ? (
            <View style={styles.actions}>
              <Text accessibilityLiveRegion="polite" style={styles.detail}>
                {checking
                  ? "Checking payment options..."
                  : lookup?.branch
                    ? "Online payment is unavailable for this bill."
                    : "We couldn't verify this bill. Check your bills for updates or try again."}
              </Text>
              {!checking &&
                (lookup?.branch ? (
                  <PrimaryButton
                    label="Contact support"
                    onPress={() => router.push("/support")}
                  />
                ) : (
                  <PrimaryButton label="Try again" onPress={beginPayment} />
                ))}
              <SecondaryButton
                label="Back to bills"
                onPress={() => router.replace("/bills" as Href)}
              />
            </View>
          ) : (
            <>
              {!resume && (
                <View style={styles.methods}>
                  <View style={styles.methodsHeader}>
                    <Text style={styles.methodsTitle}>Pay with</Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Manage saved payment methods"
                      onPress={() =>
                        router.push(
                          "/account/payment-methods?from=payment" as Href,
                        )
                      }
                      style={[styles.manageMethods, minimumTouchTarget]}
                    >
                      <Text style={styles.manageMethodsText}>Manage</Text>
                    </TouchableOpacity>
                  </View>
                  <PaymentMethod
                    icon="cellphone"
                    title="Mobile money"
                    selected={method === "mobile"}
                    onPress={() => setSelectedPaymentMethod("mobile")}
                  />
                  {!live && (
                    <PaymentMethod
                      icon="wallet-outline"
                      title="Cargo wallet"
                      subtitle={`Available ${formatMockKwacha(walletBalance)}${walletAvailable ? "" : " · Add balance first"}`}
                      selected={method === "wallet"}
                      onPress={() => setSelectedPaymentMethod("wallet")}
                    />
                  )}
                </View>
              )}
              {method === "mobile" &&
              !checking &&
              !resume &&
              !lookup?.unavailable ? (
                <MobileMoneyFields
                  value={mobileMoney}
                  onChange={setMobileMoney}
                />
              ) : null}
              {method === "wallet" && !walletAvailable ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Add wallet balance"
                  onPress={() => router.push("/bills/wallet" as Href)}
                  style={[styles.walletWarning, minimumTouchTarget]}
                >
                  <AppIcon
                    name="alert-circle-outline"
                    size={18}
                    color={nwcColors.warning}
                  />
                  <Text style={styles.walletWarningText}>
                    This wallet needs{" "}
                    {formatMockKwacha(invoice.amountValue - walletBalance)}{" "}
                    more. Add balance first.
                  </Text>
                </TouchableOpacity>
              ) : null}
              {unavailable && !checking && !resume && !lookup?.unavailable ? (
                <Text style={styles.detail}>
                  {invoice.currencyCode !== "ZMW"
                    ? "Contact your branch for payment in this currency."
                    : "Use a Zambian mobile money number (+260)."}
                </Text>
              ) : null}
              <View style={styles.actions}>
                {live &&
                method === "mobile" &&
                !checking &&
                !resume &&
                !unavailable &&
                !lookup?.unavailable ? (
                  <Text style={styles.detail}>
                    Approving the prompt on {mobileMoney.phone} can debit{" "}
                    {invoice.amount} from your mobile money account. Check the
                    amount and recipient before approving.
                  </Text>
                ) : null}
                <PrimaryButton
                  label={
                    checking
                      ? "Checking payment…"
                      : lookup?.unavailable
                        ? "Retry payment check"
                        : resume
                          ? "Check payment status"
                          : `Pay with ${paymentMethodLabel(method)}`
                  }
                  icon="arrow-right"
                  disabled={
                    checking ||
                    (!lookup?.unavailable &&
                      !resume &&
                      (unavailable ||
                        (method === "mobile" &&
                          !isValidMobileMoneyPhone(mobileMoney.phone)) ||
                        (method === "wallet" && !walletAvailable)))
                  }
                  onPress={beginPayment}
                />
                <SecondaryButton label="Cancel" onPress={() => router.back()} />
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </Screen>
  );
}

function PaymentMethod({
  icon,
  title,
  subtitle,
  selected = false,
  onPress,
}: {
  icon: "cellphone" | "bank-outline" | "wallet-outline";
  title: string;
  subtitle?: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <TouchableOpacity
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={title}
      accessibilityHint={`Use ${title} for this payment`}
      activeOpacity={0.77}
      onPress={onPress}
      style={[
        [styles.method, selected && styles.methodSelected],
        minimumTouchTarget,
      ]}
    >
      <View style={[styles.methodIcon, selected && styles.methodIconSelected]}>
        <AppIcon
          name={icon}
          size={21}
          color={selected ? nwcColors.primaryInk : nwcColors.brandNavy}
        />
      </View>
      <View style={styles.methodCopy}>
        <Text style={styles.methodTitle}>{title}</Text>
        {subtitle ? (
          <Text style={styles.methodSubtitle}>{subtitle}</Text>
        ) : null}
      </View>
      <RoundCheck checked={selected} />
    </TouchableOpacity>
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
    headerSpacer: { height: 44, width: 44 },
    content: { flexGrow: 1, paddingTop: 24, gap: 20 },
    titleBlock: { gap: 3 },
    title: {
      color: nwcColors.foreground,
      fontSize: 30,
      lineHeight: 38,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: -0.5,
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
    invoice: {
      minHeight: 80,
      gap: 9,
      borderRadius: 22,
      backgroundColor: nwcColors.surfaceRaised,
    },
    invoiceTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    invoiceReference: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: 0.6,
    },
    shipment: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    methods: { gap: 9 },
    methodsHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    manageMethods: {
      minHeight: 32,
      paddingHorizontal: 5,
      justifyContent: "center",
    },
    manageMethodsText: {
      color: nwcColors.info,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
    methodsTitle: {
      color: nwcColors.foreground,
      fontSize: 17,
      lineHeight: 23,
      fontFamily: "Poppins_600SemiBold",
      marginBottom: 1,
    },
    method: {
      minHeight: 64,
      borderWidth: 1,
      borderColor: nwcColors.border,
      borderRadius: 19,
      padding: 11,
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      backgroundColor: nwcColors.surface,
    },
    methodSelected: {
      borderColor: nwcColors.brandNavy,
      backgroundColor: nwcColors.surfaceRaised,
    },
    methodIcon: {
      height: 42,
      width: 42,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: nwcColors.surfaceRaised,
    },
    methodIconSelected: { backgroundColor: nwcColors.primary },
    methodCopy: { flex: 1, gap: 1 },
    methodTitle: {
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    methodSubtitle: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_500Medium",
    },
    walletWarning: {
      borderRadius: 15,
      padding: 11,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      backgroundColor: nwcColors.surfaceRaised,
    },
    walletWarningText: {
      flex: 1,
      color: nwcColors.tint745100,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    actions: { gap: 10, marginTop: "auto", paddingBottom: 16 },
  });
