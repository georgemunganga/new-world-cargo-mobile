import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import {
  InvoiceSkeleton,
  Skeleton,
  SkeletonGroup,
} from "@/src/shared/ui/skeleton";
import { useMobileInputStyles } from "@/src/features/forms/mobile-input";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";
import { router, useLocalSearchParams, type Href } from "expo-router";

import { AppIcon } from "@/src/shared/ui/app-icon";
import { useFloatingNavigationClearance } from "@/src/shared/ui/navigation/use-floating-navigation-clearance";
import { Card, Screen, StatusBadge } from "@/src/shared/ui/nwc-ui";
import {
  calculateDisplayOutstandingBalance,
  filterDisplayInvoices,
  invoiceReminderLabel,
  type BillingDisplayInvoice,
} from "@/src/domain/billing";

import { useCustomerBillingAccount } from "@/src/features/billing/state/customer-billing-account";

export default function BillsScreen() {
  const mobileInputStyles = useMobileInputStyles();

  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const {
    walletLoading,
    walletError,
    billingLoading,
    billingError,
    refreshBilling,
    invoices,
    selectInvoice,
    walletBalance,
    reminders,
  } = useCustomerBillingAccount();
  const floatingNavigationClearance = useFloatingNavigationClearance();
  const { state } = useLocalSearchParams<{ state?: "loading" | "error" }>();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | BillingDisplayInvoice["status"]>(
    "all",
  );
  const visibleInvoices = useMemo(
    () => filterDisplayInvoices(invoices, query, filter),
    [filter, invoices, query],
  );
  const recent = visibleInvoices.slice(0, 3);
  const older = visibleInvoices.slice(3);
  const outstanding = calculateDisplayOutstandingBalance(invoices);
  const outstandingLabel = formatAggregateAmount(
    outstanding,
    invoices
      .filter((invoice) => invoice.status === "unpaid")
      .map((invoice) => invoice.amount),
  );
  const walletLabel = formatAggregateAmount(
    walletBalance,
    invoices.map((invoice) => invoice.amount),
  );
  const openInvoice = (invoiceId: string) => {
    selectInvoice(invoiceId);
    router.push(`/bills/${invoiceId}` as Href);
  };
  if ((billingLoading && !invoices.length) || state === "loading")
    return (
      <Screen>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
          <Text style={styles.title}>Bills</Text>
          <InvoiceSkeleton />
        </ScrollView>
      </Screen>
    );
  if (billingError && !invoices.length)
    return (
      <BillsState
        icon="alert-circle-outline"
        title="Could not load bills"
        detail={billingError}
        actionLabel="Try again"
        onAction={refreshBilling}
      />
    );
  if (state === "error")
    return (
      <BillsState
        icon="alert-circle-outline"
        title="We could not load your bills"
        detail="Your cargo records are safe. Try again when ready."
        actionLabel="Try again"
        onAction={() => router.replace("/bills" as Href)}
      />
    );
  return (
    <Screen>
      <View style={styles.page}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: floatingNavigationClearance },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>
              Bills
            </Text>
            <Text style={styles.detail}>
              Every cargo charge and receipt, in one place.
            </Text>
          </View>
          <BillBalancePanel
            label={outstanding ? "Outstanding balance" : "All bills paid"}
            amount={
              outstanding
                ? outstandingLabel
                : formatAggregateAmount(
                    0,
                    invoices.map((invoice) => invoice.amount),
                  )
            }
            detail={
              outstanding
                ? "Review an invoice to see charges or pay."
                : "Your paid receipts are ready when you need them."
            }
          >
            <StatusBadge
              label={
                outstanding
                  ? `${invoices.filter((invoice) => invoice.status === "unpaid").length} due`
                  : "Up to date"
              }
              tone={outstanding ? "warning" : "success"}
            />
          </BillBalancePanel>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open Cargo Wallet"
            accessibilityHint={`Available balance ${walletLabel}`}
            onPress={() => router.push("/bills/wallet" as Href)}
            activeOpacity={0.74}
            style={[minimumTouchTarget, styles.walletCard]}
          >
            <View style={styles.walletIcon}>
              <AppIcon
                name="wallet-outline"
                size={20}
                color={nwcColors.primaryInk}
              />
            </View>
            <View style={styles.walletCopy}>
              <Text style={styles.walletTitle}>Cargo Wallet</Text>
              {walletLoading ? (
                <SkeletonGroup label="Loading wallet balance">
                  <Skeleton style={{ height: 14, width: 100 }} />
                </SkeletonGroup>
              ) : (
                <Text style={styles.walletDetail}>
                  {walletError
                    ? "Balance unavailable"
                    : `Available ${walletLabel}`}
                </Text>
              )}
            </View>
            <AppIcon
              name="chevron-right"
              size={21}
              color={nwcColors.foreground}
            />
          </TouchableOpacity>
          <View style={[mobileInputStyles.frame, styles.search]}>
            <AppIcon name="magnify" size={20} color={nwcColors.muted} />
            <TextInput
              accessibilityLabel="Search invoices or shipments"
              value={query}
              onChangeText={setQuery}
              placeholder="Search invoice or shipment"
              placeholderTextColor={nwcColors.tint91A0AE}
              returnKeyType="search"
              style={[mobileInputStyles.text, styles.searchInput]}
            />
          </View>
          <View accessibilityRole="tablist" style={styles.filters}>
            {(["all", "unpaid", "paid"] as const).map((option) => (
              <TouchableOpacity
                key={option}
                accessibilityRole="tab"
                accessibilityState={{ selected: filter === option }}
                accessibilityLabel={`Show ${option} invoices`}
                activeOpacity={0.74}
                onPress={() => setFilter(option)}
                style={[
                  [styles.filter, filter === option && styles.filterActive],
                  minimumTouchTarget,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    filter === option && styles.filterTextActive,
                  ]}
                >
                  {option === "all"
                    ? "All"
                    : option === "unpaid"
                      ? "Unpaid"
                      : "Paid"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <InvoiceSection
            title="Recent invoices"
            eyebrow="Latest"
            invoices={recent}
            onOpen={openInvoice}
            reminders={reminders}
          />
          {older.length ? (
            <InvoiceSection
              title="Older invoices"
              eyebrow="Archive"
              invoices={older}
              onOpen={openInvoice}
              reminders={reminders}
            />
          ) : null}
          {visibleInvoices.length === 0 ? (
            <Card style={styles.empty}>
              <View style={styles.emptyIcon}>
                <AppIcon
                  name="file-search-outline"
                  size={24}
                  color={nwcColors.info}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {invoices.length ? "No invoices match" : "No invoices yet"}
              </Text>
              <Text style={styles.emptyDetail}>
                {invoices.length
                  ? "Try another shipment reference, invoice number, or filter."
                  : "Your cargo invoices will appear here."}
              </Text>
              {(filter !== "all" || query.length > 0) && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Clear bill filters"
                  onPress={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                  style={[styles.clearButton, minimumTouchTarget]}
                >
                  <Text style={styles.clearText}>Clear filters</Text>
                </TouchableOpacity>
              )}
            </Card>
          ) : null}
        </ScrollView>
      </View>
    </Screen>
  );
}

export function BillBalancePanel({
  label,
  amount,
  detail,
  children,
}: {
  label: string;
  amount: string;
  detail: string;
  children?: ReactNode;
}) {
  const colors = useNwcColors();
  const styles = createThemedStyles_styles(colors);
  return (
    <View style={styles.balanceHero}>
      <View style={styles.balanceTop}>
        <Text style={styles.balanceLabel}>{label}</Text>
        {children}
      </View>
      <Text style={styles.amount}>{amount}</Text>
      <Text style={styles.balanceFooter}>{detail}</Text>
    </View>
  );
}

function formatAggregateAmount(amount: number, formattedSamples: string[]) {
  const currencies = Array.from(
    new Set(
      formattedSamples
        .map((sample) => sample.trim().split(/\s+/)[0])
        .filter(Boolean),
    ),
  );
  const currency = currencies.length === 1 ? currencies[0] : "Total";
  return `${currency} ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function InvoiceSection({
  title,
  eyebrow,
  invoices,
  onOpen,
  reminders,
}: {
  title: string;
  eyebrow: string;
  invoices: BillingDisplayInvoice[];
  onOpen: (invoiceId: string) => void;
  reminders: Record<string, boolean>;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  if (!invoices.length) return null;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
        <Text style={styles.shown}>{invoices.length} shown</Text>
      </View>
      <Card style={styles.ledger}>
        {invoices.map((invoice, index) => (
          <TouchableOpacity
            key={invoice.id}
            accessibilityRole="button"
            accessibilityLabel={`View invoice ${invoice.reference}`}
            accessibilityHint={`${invoice.shipmentLabel}, ${invoice.amount}, ${invoice.status}`}
            activeOpacity={0.72}
            onPress={() => onOpen(invoice.id)}
            style={[
              minimumTouchTarget,
              styles.invoiceRow,
              index !== invoices.length - 1 && styles.invoiceDivider,
            ]}
          >
            <View
              style={[
                styles.invoiceIcon,
                invoice.status === "paid" && styles.invoiceIconPaid,
              ]}
            >
              <AppIcon
                name="receipt-text-outline"
                size={21}
                color={nwcColors.primaryInk}
              />
            </View>
            <View style={styles.invoiceCopy}>
              <View style={styles.invoiceTitleLine}>
                <Text numberOfLines={1} style={styles.invoiceTitle}>
                  {invoice.shipmentLabel}
                </Text>
                <StatusBadge
                  label={invoice.status === "paid" ? "Paid" : "Due"}
                  tone={invoice.status === "paid" ? "success" : "warning"}
                />
              </View>
              <Text numberOfLines={1} style={styles.invoiceMeta}>
                {invoice.reference} ·{" "}
                {invoice.status === "paid"
                  ? `Paid ${invoice.paidAt}`
                  : `Due ${invoice.dueAt}`}
              </Text>
              {invoice.status === "unpaid" && reminders[invoice.id] ? (
                <View style={styles.reminder}>
                  <AppIcon
                    name="bell-outline"
                    size={11}
                    color={nwcColors.warning}
                  />
                  <Text style={styles.reminderText}>
                    {invoiceReminderLabel(invoice)}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.invoiceAmount}>
              <Text style={styles.invoiceAmountText}>{invoice.amount}</Text>
              <AppIcon name="chevron-right" size={19} color={nwcColors.muted} />
            </View>
          </TouchableOpacity>
        ))}
      </Card>
    </View>
  );
}

function BillsState({
  icon,
  title,
  detail,
  actionLabel,
  onAction,
}: {
  icon: Parameters<typeof AppIcon>[0]["name"];
  title: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <Screen>
      <View style={styles.statePage}>
        <View style={styles.stateIcon}>
          <AppIcon name={icon} size={30} color={nwcColors.primaryInk} />
        </View>
        <Text style={styles.stateTitle}>{title}</Text>
        <Text style={styles.stateDetail}>{detail}</Text>
        {actionLabel && onAction ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onAction}
            style={[styles.stateButton, minimumTouchTarget]}
          >
            <Text style={styles.stateButtonText}>{actionLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </Screen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: nwcColors.background },
    content: { paddingHorizontal: 20, paddingTop: 24, gap: 16 },
    header: { gap: 4 },
    title: {
      color: nwcColors.foreground,
      fontSize: 30,
      lineHeight: 38,
      fontFamily: "Poppins_800ExtraBold",
      letterSpacing: -0.5,
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: "Poppins_500Medium",
    },
    balanceHero: {
      gap: 8,
      minHeight: 151,
      borderRadius: 28,
      padding: 19,
      backgroundColor: nwcColors.brandNavy,
      justifyContent: "space-between",
    },
    balanceTop: {
      flexWrap: "wrap",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    balanceLabel: {
      color: nwcColors.tintD8E4E9,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    amount: {
      color: nwcColors.white,
      fontSize: 31,
      lineHeight: 39,
      fontFamily: "Poppins_800ExtraBold",
      letterSpacing: -0.6,
    },
    balanceFooter: {
      borderTopWidth: 1,
      borderTopColor: nwcColors.tint31536A,
      paddingTop: 11,
      color: nwcColors.tintC9D9E1,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    walletCard: {
      minHeight: 68,
      paddingVertical: 12,
      borderRadius: 20,
      paddingHorizontal: 13,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: nwcColors.surface,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    walletIcon: {
      width: 39,
      height: 39,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    walletCopy: { flex: 1, gap: 3 },
    walletTitle: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_800ExtraBold",
    },
    walletDetail: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
    search: {
      minHeight: 52,
      borderRadius: buttonRadius,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surface,
      paddingHorizontal: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
    },
    searchInput: {
      flex: 1,
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    filters: {
      flexWrap: "wrap",
      alignSelf: "flex-start",
      flexDirection: "row",
      gap: 3,
      padding: 4,
      borderRadius: 15,
      backgroundColor: nwcColors.surfaceRaised,
    },
    filter: {
      minHeight: 34,
      borderRadius: 11,
      paddingHorizontal: 15,
      alignItems: "center",
      justifyContent: "center",
    },
    filterActive: { backgroundColor: nwcColors.surface },
    filterText: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_800ExtraBold",
    },
    filterTextActive: { color: nwcColors.foreground },
    section: { gap: 9, marginTop: 5 },
    sectionHeader: {
      flexWrap: "wrap",
      gap: 5,
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
    },
    eyebrow: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_700Bold",
      letterSpacing: 0.55,
      textTransform: "uppercase",
    },
    sectionTitle: {
      marginTop: 2,
      color: nwcColors.foreground,
      fontSize: 18,
      lineHeight: 24,
      fontFamily: "Poppins_800ExtraBold",
    },
    shown: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    ledger: { paddingVertical: 0, paddingHorizontal: 17, borderRadius: 24 },
    invoiceRow: {
      minHeight: 76,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 11,
    },
    invoiceDivider: {
      borderBottomWidth: 1,
      borderBottomColor: nwcColors.border,
    },
    invoiceIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.tintFFF1CA,
    },
    invoiceIconPaid: { backgroundColor: nwcColors.tintDDF3E9 },
    invoiceCopy: { minWidth: 0, flex: 1, gap: 3 },
    invoiceTitleLine: {
      flexWrap: "wrap",
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    invoiceTitle: {
      flexShrink: 1,
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_800ExtraBold",
    },
    invoiceMeta: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_500Medium",
    },
    reminder: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      marginTop: 1,
    },
    reminderText: {
      color: nwcColors.tint9A6A00,
      fontSize: 10,
      lineHeight: 13,
      fontFamily: "Poppins_700Bold",
    },
    invoiceAmount: { maxWidth: "40%", alignItems: "flex-end", gap: 1 },
    invoiceAmountText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_800ExtraBold",
    },
    empty: { alignItems: "center", gap: 7, paddingVertical: 24 },
    emptyIcon: {
      width: 47,
      height: 47,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.tintEDF3F5,
    },
    emptyTitle: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: "Poppins_800ExtraBold",
    },
    emptyDetail: {
      maxWidth: 270,
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_500Medium",
      textAlign: "center",
    },
    clearButton: {
      marginTop: 4,
      minHeight: 34,
      paddingHorizontal: 12,
      borderRadius: buttonRadius,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    clearText: {
      color: nwcColors.primaryInk,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_800ExtraBold",
    },
    statePage: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 32,
      gap: 9,
      backgroundColor: nwcColors.background,
    },
    stateIcon: {
      width: 68,
      height: 68,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
      marginBottom: 6,
    },
    stateTitle: {
      color: nwcColors.foreground,
      fontSize: 23,
      lineHeight: 29,
      fontFamily: "Poppins_800ExtraBold",
      textAlign: "center",
    },
    stateDetail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
      textAlign: "center",
    },
    stateButton: {
      minHeight: 45,
      marginTop: 8,
      borderRadius: buttonRadius,
      paddingHorizontal: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    stateButtonText: {
      color: nwcColors.primaryInk,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_800ExtraBold",
    },
  });
