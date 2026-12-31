import { minimumTouchTarget } from "@/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { InvoiceSkeleton, Skeleton, SkeletonGroup } from "@/ui/skeleton";
import { useMobileInputStyles } from "@/ui/mobile-input";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";

import { AppIcon } from "@/ui/app-icon";
import { useFloatingNavigationClearance } from "@/ui/navigation/use-floating-navigation-clearance";
import { Card, Screen, StatusBadge } from "@/ui/nwc-ui";
import { DeskHeading } from "@/ui/desk-heading";
import {
  calculateDisplayOutstandingBalance,
  filterDisplayInvoices,
  invoiceReminderLabel,
  isInvoiceOverdue,
  invoiceStatusPresentation,
  isInvoicePayable,
  type BillingDisplayInvoice,
} from "@/lib/domain/billing";

import { useCustomerBillingAccount } from "@/stores/customer-billing-account";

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
  const outstandingCount = invoices.filter((invoice) =>
    isInvoicePayable(invoice.status),
  ).length;
  const outstandingLabel = formatAggregateAmount(
    outstanding,
    invoices
      .filter((invoice) => isInvoicePayable(invoice.status))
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
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <DeskHeading
              eyebrow="YOUR FINANCES / 03"
              title="Bills & wallet"
              detail="Every cargo charge and receipt, in one place."
            />
          </View>
          <BillBalancePanel
            label={
              outstanding
                ? "Outstanding balance"
                : invoices.length
                  ? "No outstanding balance"
                  : "No bills to pay"
            }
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
                : invoices.length
                  ? "No invoices currently need payment. Check each invoice status for details."
                  : "Your invoice balance will appear here when available."
            }
          >
            <StatusBadge
              label={
              outstanding
                  ? `${outstandingCount} outstanding`
                  : invoices.length
                    ? "No outstanding amount"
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
            style={[styles.walletCard, minimumTouchTarget]}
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
          <View style={[styles.search, mobileInputStyles.frame]}>
            <AppIcon name="magnify" size={20} color={nwcColors.muted} />
            <TextInput
              accessibilityLabel="Search invoices or shipments"
              value={query}
              onChangeText={setQuery}
              placeholder="Search invoice or shipment"
              placeholderTextColor={nwcColors.tint91A0AE}
              returnKeyType="search"
              style={[styles.searchInput, mobileInputStyles.text]}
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
              <Text style={styles.emptyTitle}>No invoices match</Text>
              <Text style={styles.emptyDetail}>
                Try another shipment reference, invoice number, or filter.
              </Text>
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
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
        <Text style={styles.shown}>{invoices.length} shown</Text>
      </View>
      <Card style={styles.ledger}>
        {invoices.map((invoice, index) => {
          const statusPresentation = invoiceStatusPresentation(invoice.status);
          const dateLabel =
            invoice.status === "paid"
              ? `Paid ${invoice.paidAt ?? "Confirmed"}`
              : isInvoicePayable(invoice.status)
                ? isInvoiceOverdue(invoice.status)
                  ? `Overdue · was due ${invoice.dueAt ?? "date to confirm"}`
                  : `Due ${invoice.dueAt ?? "date to confirm"}`
                : statusPresentation.label;
          return (
          <TouchableOpacity
            key={invoice.id}
            accessibilityRole="button"
            accessibilityLabel={`View invoice ${invoice.reference}`}
            accessibilityHint={`${invoice.shipmentLabel}, ${invoice.amount}, ${invoice.status}`}
            activeOpacity={0.72}
            onPress={() => onOpen(invoice.id)}
            style={[
              [
                styles.invoiceRow,
                index !== invoices.length - 1 && styles.invoiceDivider,
              ],
              minimumTouchTarget,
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
                  label={statusPresentation.label}
                  tone={statusPresentation.tone}
                />
              </View>
              <Text numberOfLines={1} style={styles.invoiceMeta}>
                {invoice.reference} · {dateLabel}
              </Text>
              {isInvoicePayable(invoice.status) && reminders[invoice.id] ? (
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
          );
        })}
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
    content: { paddingHorizontal: 24, paddingTop: 24, gap: 20 },
    header: { gap: 4 },
    title: {
      color: nwcColors.foreground,
      fontSize: 42,
      lineHeight: 50,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: -1.6,
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: "Poppins_500Medium",
    },
    balanceHero: {
      borderBottomRightRadius: 40,
      marginHorizontal: -24,
      borderTopWidth: 4,
      borderTopColor: nwcColors.primary,
      minHeight: 220,
      borderRadius: 0,
      padding: 24,
      backgroundColor: nwcColors.brandNavy,
      justifyContent: "space-between",
    },
    balanceTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    balanceLabel: {
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: nwcColors.tintD8E4E9,
      fontSize: 10,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    amount: {
      color: nwcColors.white,
      fontSize: 46,
      lineHeight: 58,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: -1.8,
    },
    balanceFooter: {
      borderTopWidth: 0,
      borderTopColor: nwcColors.border,
      paddingTop: 11,
      color: nwcColors.tintC9D9E1,
      fontSize: 12,
      lineHeight: 20,
      fontFamily: "Poppins_600SemiBold",
    },
    walletCard: {
      paddingVertical: 16,
      borderBottomWidth: 1,
      minHeight: 64,
      borderRadius: 0,
      paddingHorizontal: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      backgroundColor: nwcColors.surface,
      borderWidth: 0,
      borderColor: nwcColors.border,
    },
    walletIcon: {
      width: 44,
      height: 44,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    walletCopy: { flex: 1, gap: 1 },
    walletTitle: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    walletDetail: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
    search: {
      minHeight: 52,
      borderRadius: 17,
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
      borderBottomWidth: 1,
      borderBottomColor: nwcColors.border,
      alignSelf: "flex-start",
      flexDirection: "row",
      gap: 4,
      padding: 0,
      borderRadius: 0,
      backgroundColor: nwcColors.background,
    },
    filter: {
      borderBottomWidth: 3,
      borderBottomColor: nwcColors.background,
      minHeight: 34,
      borderRadius: 0,
      paddingHorizontal: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    filterActive: {
      borderBottomColor: nwcColors.primary,
      backgroundColor: nwcColors.background,
    },
    filterText: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
    filterTextActive: { color: nwcColors.foreground },
    section: { gap: 9, marginTop: 5 },
    sectionHeader: {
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
      fontFamily: "Poppins_600SemiBold",
    },
    shown: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    ledger: {
      borderRadius: 0,
      padding: 0,
      borderWidth: 0,
      backgroundColor: nwcColors.background,
      paddingVertical: 0,
    },
    invoiceRow: {
      minHeight: 76,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 22,
    },
    invoiceDivider: {
      borderBottomWidth: 1,
      borderBottomColor: nwcColors.border,
    },
    invoiceIcon: {
      width: 42,
      height: 42,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceRaised,
    },
    invoiceIconPaid: { backgroundColor: nwcColors.surfaceRaised },
    invoiceCopy: { minWidth: 0, flex: 1, gap: 3 },
    invoiceTitleLine: { flexDirection: "row", alignItems: "center", gap: 5 },
    invoiceTitle: {
      flexShrink: 1,
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 24,
      fontFamily: "Poppins_600SemiBold",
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
    invoiceAmount: { alignItems: "flex-end", gap: 1 },
    invoiceAmountText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    empty: { alignItems: "center", gap: 7, paddingVertical: 24 },
    emptyIcon: {
      width: 47,
      height: 47,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceRaised,
    },
    emptyTitle: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: "Poppins_600SemiBold",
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
      minHeight: 44,
      paddingHorizontal: 12,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    clearText: {
      color: nwcColors.primaryInk,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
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
      fontFamily: "Poppins_600SemiBold",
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
      borderRadius: 15,
      paddingHorizontal: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    stateButtonText: {
      color: nwcColors.primaryInk,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
  });
