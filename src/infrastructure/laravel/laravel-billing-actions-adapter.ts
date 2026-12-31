import { apiClient } from "@/src/infrastructure/api/client";
import { mobileEnv } from "@/src/infrastructure/config/env";
import { invoicePaymentStore } from "@/src/infrastructure/storage/invoice-payment-store";
import { createInvoicePaymentRecovery } from "./invoice-payment-recovery";
export { paymentStateFromProvider } from "./invoice-payment-recovery";
import { isValidInternationalMobile } from "@/src/domain/auth/auth-flow";
import type {
  CustomerInvoice,
  PaymentMethod,
  SavedPaymentMethod,
  WalletActivity,
  WalletSnapshot,
} from "@/src/domain/billing";
import type { BillingActionsRepository } from "@/src/infrastructure/repositories/types";

type PortalMoney = { currency?: string; amountMinor?: number | string };
type LaravelWalletResponse = {
  currency?: string;
  balance?: number | string;
  activity?: WalletActivity[];
  availableBalance?: PortalMoney;
  pendingBalance?: PortalMoney;
};
type LaravelWalletLedgerResponse = {
  id?: string | number;
  type?: string;
  status?: string;
  amount?: PortalMoney;
  createdAt?: string | null;
};
type LaravelPaymentMethodResponse = SavedPaymentMethod;
type LaravelResolutionResponse = NonNullable<CustomerInvoice["resolution"]>;

const invoicePayments = createInvoicePaymentRecovery(apiClient, invoicePaymentStore, mobileEnv.apiBaseUrl);

function mapWallet(raw: LaravelWalletResponse): WalletSnapshot {
  const balance = raw.availableBalance
    ? Number(raw.availableBalance.amountMinor ?? 0) / 100
    : typeof raw.balance === "number"
      ? raw.balance
      : Number(raw.balance ?? 0);
  return {
    currencyCode: raw.availableBalance?.currency ?? raw.currency ?? "ZMW",
    balance: Number.isFinite(balance) ? balance : 0,
    activity: raw.activity ?? [],
  };
}

function mapWalletActivity(raw: LaravelWalletLedgerResponse): WalletActivity {
  const amount = Number(raw.amount?.amountMinor ?? 0) / 100;
  return {
    id: String(raw.id ?? raw.createdAt ?? Date.now()),
    label:
      raw.type === "payment"
        ? "Wallet payment"
        : raw.status === "pending"
          ? "Deposit awaiting confirmation"
          : raw.status === "failed"
            ? "Deposit not completed"
            : "Wallet deposit",
    detail: raw.status ?? "Posted",
    amount: Number.isFinite(amount) ? amount : 0,
    type: raw.type === "payment" ? "payment" : "topup",
    time: raw.createdAt ?? "Recently",
  };
}

async function getWalletSnapshot(): Promise<WalletSnapshot> {
  const [wallet, activity] = await Promise.all([
    apiClient.get<{ data: LaravelWalletResponse }>("/api/v1/wallet"),
    apiClient.get<{ data: LaravelWalletLedgerResponse[] }>(
      "/api/v1/wallet/transactions",
    ),
  ]);
  return {
    ...mapWallet(wallet.data),
    activity: activity.data.map(mapWalletActivity),
  };
}

export const laravelBillingActionsRepository: BillingActionsRepository = {
  async listPaymentMethods() {
    const response = await apiClient.get<{
      data: LaravelPaymentMethodResponse[];
    }>("/api/v1/payment-methods");
    return response.data.filter((method) => method.method !== "card");
  },
  async savePaymentMethod(method: Exclude<PaymentMethod, "wallet">, details) {
    if (method === "card")
      throw new Error("Bank cards are disabled in the mobile app.");
    if (!details || !isValidInternationalMobile(details.phone))
      throw new Error("Enter a mobile money number with country code.");
    const response = await apiClient.post<{
      data: LaravelPaymentMethodResponse;
    }>("/api/v1/payment-methods", {
      method,
      label: "Mobile money",
      detail: `${details.provider} · ${details.phone}`,
      phone: details.phone,
      provider: details.provider,
    });
    return response.data;
  },
  async removePaymentMethod(methodId) {
    await apiClient.delete(
      `/api/v1/payment-methods/${encodeURIComponent(methodId)}`,
    );
  },
  async setDefaultPaymentMethod(methodId) {
    const response = await apiClient.patch<{
      data: LaravelPaymentMethodResponse[];
    }>(`/api/v1/payment-methods/${encodeURIComponent(methodId)}/default`);
    return response.data.filter((method) => method.method !== "card");
  },
  async getWallet() {
    return getWalletSnapshot();
  },
  async topUpWallet() {
    // Direct customer deposits are disabled by Finance.
    throw new Error(
      "Wallet deposits are unavailable. Please contact your branch.",
    );
  },
  hasInvoiceAttempt: invoicePayments.hasInvoiceAttempt,
  confirmInvoicePayment: invoicePayments.confirm,
  async setInvoiceReminder(invoiceId, enabled) {
    await apiClient.patch(
      `/api/v1/invoices/${encodeURIComponent(invoiceId)}/reminder`,
      { enabled },
    );
  },
  async disputeInvoice(invoiceId) {
    const response = await apiClient.post<{ data: LaravelResolutionResponse }>(
      `/api/v1/invoices/${encodeURIComponent(invoiceId)}/disputes`,
    );
    return response.data;
  },
};
