import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import {
  linkedBill,
  shipmentPaymentAction,
} from "@/src/domain/shipment-payment";
import { displayInvoiceFromCustomerInvoice } from "@/src/domain/billing";
import { repositories } from "@/src/infrastructure/repositories";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { useCustomerBillingAccount } from "../state/customer-billing-account";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { Text } from "@/src/shared/ui/typography";
import { PrimaryButton, SecondaryButton } from "@/src/shared/ui/nwc-ui";

export function ShipmentPayment({
  id,
  compact = false,
}: {
  id: string;
  compact?: boolean;
}) {
  if (!/^[1-9]\d*$/.test(id) || !repositories.billing.shipmentBalance)
    return null;
  return <Payment key={id} id={id} compact={compact} />;
}
function Payment({ id, compact }: { id: string; compact: boolean }) {
  const colors = useNwcColors();
  const focused = useIsFocused();
  const { openShipmentInvoice, hasInvoiceAttempt } =
    useCustomerBillingAccount();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const billing = repositories.billing;
  const query = useCustomerQuery({
    queryKey: ["shipment-payment", id],
    enabled: focused,
    staleTime: 15000,
    retry: 1,
    queryFn: async () => {
      try {
        const balance = await billing.shipmentBalance!(id);
        const action = shipmentPaymentAction(balance);
        if (action !== "review") return { balance, action };
        const invoiceId = balance.invoiceId!;
        if (await hasInvoiceAttempt(invoiceId))
          return { balance, action: "check" as const };
        const review = await billing.reviewInvoice!(invoiceId);
        return { balance, action: shipmentPaymentAction(balance, review) };
      } catch (cause) {
        const match = linkedBill(id, await billing.listInvoices());
        if (!match) throw cause;
        return match;
      }
    },
  });
  const data = query.data;
  if (query.status === "loading") return null;
  if (!data || query.isStale || error || data.action === "unavailable")
    return compact && !error ? null : (
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="alert" style={{ color: colors.muted }}>
          Could not verify this bill.
        </Text>
        <SecondaryButton
          label="Try again"
          onPress={async () => {
            setError(false);
            await query.refetch();
          }}
        />
      </View>
    );
  const { balance, action } = data;
  if (action === "bill")
    return compact ? null : (
      <SecondaryButton
        label="View bill"
        onPress={() =>
          router.push({
            pathname: "/bills/[invoiceId]",
            params: { invoiceId: balance.invoiceId! },
          })
        }
      />
    );
  const amount =
    ("remaining" in balance
      ? balance.remaining.currency
      : balance.total.currency) +
    " " +
    (
      ("remaining" in balance
        ? balance.remaining.amountMinor
        : balance.total.amountMinor) / 100
    ).toFixed(2);
  const pay = action === "pay",
    check = action === "check",
    prepare = action === "prepare";
  if (compact && !pay && !check && !prepare) return null;
  if (action === "pending")
    return <Text style={{ color: colors.muted }}>Invoice pending</Text>;
  if (action === "paid" || action === "refunded")
    return <Text style={{ color: colors.muted }}>{balance.status}</Text>;
  const open = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (prepare) {
        await billing.shipmentBalance!(id, true);
        await query.refetch();
        return;
      }
      const invoiceId = balance.invoiceId;
      if (!invoiceId || !/^[1-9]\d*$/.test(invoiceId)) throw Error();
      const invoice = await billing.getInvoice(invoiceId);
      if (
        !invoice ||
        invoice.id !== invoiceId ||
        invoice.shipmentId !== id ||
        invoice.amount.currencyCode !== balance.total.currency ||
        Math.round(invoice.amount.amount * 100) !== balance.total.amountMinor ||
        (action === "receipt"
          ? invoice.status !== "paid"
          : invoice.status !== "unpaid" && invoice.status !== "overdue")
      ) {
        await query.refetch();
        setError(true);
        return;
      }
      openShipmentInvoice(displayInvoiceFromCustomerInvoice(invoice));
      const params = { invoiceId, shipmentId: id };
      if (action === "receipt")
        router.push({ pathname: "/bills/receipt", params });
      else if (check)
        router.push({ pathname: "/bills/payment-status", params });
      else if (pay) router.push({ pathname: "/bills/payment", params });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  if (action === "receipt")
    return (
      <SecondaryButton label="View receipt" loading={busy} onPress={open} />
    );
  if (action === "branch")
    return (
      <View style={{ gap: 10 }}>
        <Text
          style={{
            fontFamily: "Poppins_600SemiBold",
            color: colors.foreground,
          }}
        >
          Balance due {amount}
        </Text>
        <Text style={{ color: colors.muted }}>
          Online payment is unavailable for this bill.
        </Text>
        <SecondaryButton
          label="Contact support"
          onPress={() =>
            router.push({ pathname: "/support", params: { delivery: id } })
          }
        />
      </View>
    );
  return (
    <PrimaryButton
      label={
        check
          ? "Check payment status"
          : prepare
            ? "Prepare invoice"
            : "Review & pay " + amount
      }
      loading={busy}
      onPress={open}
    />
  );
}
