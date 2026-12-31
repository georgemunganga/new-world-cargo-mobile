import { useCallback } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { featureFlags } from "@/src/infrastructure/config/feature-flags";
import { router, type Href } from "expo-router";
import { AppStateScreen } from "@/src/shared/ui/system/app-state-screen";
import { mockPaymentPresentation } from "@/src/infrastructure/demo/fixtures/mock-billing";
import { useCustomerBillingAccount } from "@/src/features/billing/state/customer-billing-account";

export default function PaymentStatusScreen() {
  const {
    paymentState,
    actionError,
    setPaymentState,
    confirmSelectedInvoicePayment,
  } = useCustomerBillingAccount();
  useFocusEffect(
    useCallback(() => {
      if (
        !featureFlags.useLaravelBillingActions ||
        (paymentState !== "pending" && paymentState !== "delayed")
      )
        return;
      const subscription = AppState.addEventListener("change", (next) => {
        // Returning from a provider prompt must never create a collection.
        if (next === "active") confirmSelectedInvoicePayment(true);
      });
      return () => subscription.remove();
    }, [paymentState, confirmSelectedInvoicePayment]),
  );
  const presentation = mockPaymentPresentation(paymentState);
  const state = {
    ...presentation,
    detail:
      paymentState === "failed" && actionError
        ? actionError
        : paymentState === "delayed"
          ? "Payment is unconfirmed. Do not pay again. Check the status or contact your branch."
          : presentation.detail,
  };
  const goToBill = () => router.replace("/bills" as Href);
  if (paymentState === "pending")
    return (
      <AppStateScreen
        {...state}
        loading
        primaryLabel="Check payment status"
        onPrimary={() => confirmSelectedInvoicePayment(true)}
        secondaryLabel="Back to Bills"
        onSecondary={goToBill}
      />
    );
  if (paymentState === "confirmed")
    return (
      <AppStateScreen
        {...state}
        primaryLabel="View receipt"
        onPrimary={() => router.replace("/bills/receipt" as Href)}
        secondaryLabel="Back to Bills"
        onSecondary={goToBill}
      />
    );
  if (paymentState === "failed")
    return (
      <AppStateScreen
        {...state}
        primaryLabel="Try payment again"
        onPrimary={() => {
          setPaymentState("ready");
          router.replace("/bills/payment" as Href);
        }}
        secondaryLabel="Back to Bills"
        onSecondary={goToBill}
      />
    );
  if (paymentState === "cancelled")
    return (
      <AppStateScreen
        {...state}
        primaryLabel="Return to invoice"
        onPrimary={() => {
          setPaymentState("ready");
          router.replace("/bills/payment" as Href);
        }}
        secondaryLabel="Back to Bills"
        onSecondary={goToBill}
      />
    );
  if (paymentState === "delayed")
    return (
      <AppStateScreen
        {...state}
        primaryLabel="Check confirmation again"
        onPrimary={() => confirmSelectedInvoicePayment(true)}
        secondaryLabel="Back to Bills"
        onSecondary={goToBill}
      />
    );
  if (paymentState === "refunded")
    return (
      <AppStateScreen
        {...state}
        primaryLabel="Back to Bills"
        onPrimary={goToBill}
      />
    );
  return (
    <AppStateScreen
      {...state}
      primaryLabel="Review invoice"
      onPrimary={() => router.replace("/bills/payment" as Href)}
      secondaryLabel="Back to Bills"
      onSecondary={goToBill}
    />
  );
}
