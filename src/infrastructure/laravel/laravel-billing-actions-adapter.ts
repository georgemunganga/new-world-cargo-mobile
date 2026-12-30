import { MobileApiError } from "@/src/infrastructure/api/errors";
import { apiClient } from "@/src/infrastructure/api/client";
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
type LaravelPaymentIntentResponse = {
  invoiceId?: string;
  id?: string;
  status?: string;
  amount?: PortalMoney;
  method?: string;
  providerReference?: string | null;
};
type LaravelPaymentMethodResponse = SavedPaymentMethod;
type LaravelResolutionResponse = NonNullable<CustomerInvoice["resolution"]>;

export function paymentStateFromProvider(
  status?: string,
): "confirmed" | "failed" | "delayed" {
  if (["succeeded", "confirmed", "completed"].includes(status ?? ""))
    return "confirmed";
  if (
    ["requires_action", "processing", "pending", "review"].includes(
      status ?? "",
    )
  )
    return "delayed";
  return "failed";
}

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
  async hasInvoiceAttempt(invoiceId) {
    if (!/^[1-9]\d*$/.test(invoiceId)) throw Error("Select an invoice.");
    const { data } = await apiClient.get<{
      data: LaravelPaymentIntentResponse | null;
    }>("/api/v1/payments/invoices/" + invoiceId + "/intent");
    return (
      data !== null &&
      !(data?.id && data.invoiceId === invoiceId && data.status === "failed")
    );
  },
  async confirmInvoicePayment(input) {
    if (input.method !== "mobile")
      throw Error("This payment method is disabled.");
    const { invoice, intentId, checkOnly } = input;
    const minor = Math.round(invoice.amount.amount * 100);
    if (
      !/^[1-9]\d*$/.test(invoice.id) ||
      !Number.isSafeInteger(Number(invoice.id)) ||
      invoice.amount.currencyCode !== "ZMW" ||
      !Number.isSafeInteger(minor) ||
      minor <= 0
    )
      throw Error("Check the invoice currency and amount with your branch.");
    const matches = (amount?: PortalMoney) =>
      amount?.currency === "ZMW" && amount.amountMinor === minor;
    const base = "/api/v1/payments/invoices/" + invoice.id;
    const delayed = { state: "delayed" as const, intentId };
    let intent: LaravelPaymentIntentResponse | null;
    try {
      intent = (
        await apiClient.get<{ data: LaravelPaymentIntentResponse | null }>(
          intentId
            ? "/api/v1/payments/intents/" + encodeURIComponent(intentId)
            : base + "/intent",
        )
      ).data;
    } catch {
      return delayed;
    }
    // Never use a different invoice's failed attempt to permit another collection.
    if (intent !== null && (!intent?.id || intent.invoiceId !== invoice.id))
      return delayed;
    if (
      !intentId &&
      !checkOnly &&
      (intent === null || intent?.status === "failed")
    ) {
      const phone = input.mobileMoney?.phone;
      if (!phone || !/^\+260[79]\d{8}$/.test(phone))
        throw Error("Enter a Zambian mobile money number.");
      const { data } = await apiClient.get<{
        data: { invoiceId: string; amount: PortalMoney; methods: string[] };
      }>(base + "/checkout");
      if (
        data.invoiceId !== invoice.id ||
        !matches(data.amount) ||
        !Array.isArray(data.methods) ||
        !data.methods.includes("mobile-money")
      )
        throw Error(
          "Refresh this invoice or contact your branch before paying.",
        );
      if (!input.requestId) throw Error("Review the invoice before paying.");
      try {
        intent = (
          await apiClient.post<{ data: LaravelPaymentIntentResponse }>(
            "/api/v1/payments/intents",
            {
              invoiceId: Number(invoice.id),
              method: "mobile-money",
              phone,
              idempotencyKey: input.requestId,
            },
          )
        ).data;
      } catch (error) {
        if (
          error instanceof MobileApiError &&
          [422, 503].includes(error.options.status ?? 0)
        )
          throw error;
        return delayed;
      }
    }
    if (
      !intent?.id ||
      intent.invoiceId !== invoice.id ||
      (intentId && intent.id !== intentId) ||
      !matches(intent.amount) ||
      intent.method !== "mobile-money"
    )
      return delayed;
    // A successful collection must also be allocated to this customer's invoice.
    let paidAt: string | undefined;
    if (intent.status === "succeeded") {
      try {
        const { data } = await apiClient.get<{
          data: {
            id: string;
            status: string;
            total: PortalMoney;
            paidAt?: string;
          };
        }>("/api/v1/invoices/" + invoice.id);
        if (
          data.id !== invoice.id ||
          data.status !== "paid" ||
          !matches(data.total)
        )
          return { ...delayed, intentId: intent.id };
        paidAt = data.paidAt;
      } catch {
        return { ...delayed, intentId: intent.id };
      }
    }
    return {
      paidAt,
      state:
        intent.status === "succeeded"
          ? "confirmed"
          : intent.status === "failed"
            ? "failed"
            : "delayed",
      paymentMethodLabel: "Mobile money",
      intentId: intent.id,
    };
  },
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
