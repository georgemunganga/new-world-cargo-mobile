import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { featureFlags } from "@/src/infrastructure/config/feature-flags";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { AppStateScreen } from "@/src/shared/ui/system/app-state-screen";
import { mockPaymentPresentation } from "@/src/infrastructure/demo/fixtures/mock-billing";
import { useCustomerBillingAccount } from "@/src/features/billing/state/customer-billing-account";

export default function PaymentStatusScreen() {
  const {
    paymentState: storedState,
    selectedInvoice,
    selectedInvoiceId,
    invoices,
    selectInvoice,
    refreshBilling,
    actionError,
    setPaymentState,
    confirmSelectedInvoicePayment,
  } = useCustomerBillingAccount();
  const { invoiceId,shipmentId } = useLocalSearchParams<{invoiceId?: string;shipmentId?:string}>();
  const fromShipment = typeof shipmentId==="string" && /^[1-9]\d*$/.test(shipmentId);
  const params={invoiceId,...(fromShipment ? {shipmentId}:{})};
  const live = featureFlags.useLaravelBillingActions;
  const routeInvoice = typeof invoiceId === "string" && /^[1-9]\d*$/.test(invoiceId) ? invoiceId : undefined;
  const bound = !live || (!!routeInvoice && selectedInvoice?.id === routeInvoice && selectedInvoiceId === routeInvoice);
  const autoChecked = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (live && routeInvoice && selectedInvoiceId !== routeInvoice &&
        invoices.some(item => item.id === routeInvoice)) selectInvoice(routeInvoice);
  }, [live, routeInvoice, selectedInvoiceId, invoices, selectInvoice]);

  // Restored routes never check an automatically selected, unrelated invoice.
  const paymentState = live
    ? !bound ? "delayed" : storedState === "ready" ? "pending" : storedState
    : storedState;
  const check = () => {
    if (!bound) { refreshBilling(); return; }
    confirmSelectedInvoicePayment(true);
  };
  useFocusEffect(
    useCallback(() => {
      if (!live || !bound || !routeInvoice ||
          (paymentState !== "pending" && paymentState !== "delayed")) return;
      // On remount/relaunch, look up the durable operation, GET only.
      if (autoChecked.current !== routeInvoice) {
        autoChecked.current = routeInvoice;
        confirmSelectedInvoicePayment(true);
      }
      const subscription = AppState.addEventListener("change", (next) => {
        if (next === "active") confirmSelectedInvoicePayment(true);
      });
      return () => subscription.remove();
    }, [live, bound, routeInvoice, paymentState, confirmSelectedInvoicePayment]),
  );
  const presentation = mockPaymentPresentation(paymentState);
  const state = {
    ...presentation,
    detail:
      live && !bound
        ? "Select the original invoice from Bills to check payment confirmation. Do not pay again while the outcome is unknown."
        : paymentState === "failed" && actionError
        ? actionError
        : paymentState === "delayed"
          ? "Payment is unconfirmed. Do not pay again. Check the status or contact your branch."
          : presentation.detail,
  };
  const goToBill = () => fromShipment ? router.replace({pathname:"/tracking/[shipmentId]",params:{shipmentId:shipmentId!}}) : router.replace("/bills" as Href);
  if (paymentState === "pending")
    return (
      <AppStateScreen
        {...state}
        loading
        primaryLabel="Check payment status"
        onPrimary={check}
        secondaryLabel={fromShipment?"Back to tracking":"Back to Bills"}
        onSecondary={goToBill}
      />
    );
  if (paymentState === "confirmed")
    return (
      <AppStateScreen
        {...state}
        primaryLabel="View receipt"
        onPrimary={() => router.replace({pathname:"/bills/receipt",params})}
        secondaryLabel={fromShipment?"Back to tracking":"Back to Bills"}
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
          router.replace({pathname:"/bills/payment",params});
        }}
        secondaryLabel={fromShipment?"Back to tracking":"Back to Bills"}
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
          router.replace({pathname:"/bills/payment",params});
        }}
        secondaryLabel={fromShipment?"Back to tracking":"Back to Bills"}
        onSecondary={goToBill}
      />
    );
  if (paymentState === "delayed")
    return (
      <AppStateScreen
        {...state}
        primaryLabel={bound ? "Check confirmation again" : "Back to Bills"}
        onPrimary={bound ? check : goToBill}
        secondaryLabel={fromShipment?"Back to tracking":"Back to Bills"}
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
      onPrimary={() => router.replace({pathname:"/bills/payment",params})}
      secondaryLabel={fromShipment?"Back to tracking":"Back to Bills"}
      onSecondary={goToBill}
    />
  );
}
