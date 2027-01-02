import { MobileApiError } from "../src/infrastructure/api/errors";
import { beforeEach, describe, expect, it, vi } from "vitest";
const { post, get, stored } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), stored: new Map<string, string>() }));
vi.mock("../src/infrastructure/api/client", () => ({
  apiClient: { post, get },
}));
vi.mock("../src/infrastructure/storage/invoice-payment-store", () => ({
  invoicePaymentStore: {
    getItemAsync: async (key: string) => stored.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => { stored.set(key, value); },
    deleteItemAsync: async (key: string) => { stored.delete(key); },
  },
}));
import { laravelBillingActionsRepository as billing } from "../src/infrastructure/laravel/laravel-billing-actions-adapter";
const invoice = {
  id: "12",
  reference: "INV-12",
  amount: { amount: 20, currencyCode: "ZMW", formatted: "K 20" },
};
beforeEach(() => {
  post.mockReset();
  get.mockReset();
  stored.clear();
});
describe("mobile payment details", () => {
  const requestId = "12345678-1234-4321-8234-123456789012";
  const input = {
    invoice,
    method: "mobile" as const,
    walletBalance: 0,
    requestId,
    session: {accountId: "7"},
    mobileMoney: { phone: "+260971234567", provider: "MTN" as const },
  };
  const amount = { currency: "ZMW", amountMinor: 2000 };
  const intent = {
    invoiceId: "12",
    amount,
    id: "intent-1",
    method: "mobile-money",
    status: "processing",
  };
  const checkout = { amount, invoiceId: "12", methods: ["mobile-money"] };
  it.each(["MTN", "Airtel", "Zamtel"] as const)("sends the selected %s network with a new collection", async (provider) => {
    get.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({
      data: { ...checkout, mobileMoneyNetworks: [provider.toLowerCase()] },
    });
    post.mockResolvedValueOnce({ data: intent });
    await billing.confirmInvoicePayment({ ...input, mobileMoney: { ...input.mobileMoney, provider } });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1]).toMatchObject({ network: provider.toLowerCase(), idempotencyKey: requestId });
  });
  it("checks for open attempts on entry without collecting", async () => {
    for (const [data, expected] of [
      [null, false],
      [intent, true],
      [{ ...intent, status: "failed", canRetry: true }, false],
      [{ ...intent, status: "failed" }, true],
      [{ ...intent, status: "failed", invoiceId: "13" }, true],
    ]) {
      get.mockResolvedValueOnce({ data });
      expect(await billing.hasInvoiceAttempt!("12", input.session)).toBe(expected);
    }
    expect(post).not.toHaveBeenCalled();
  });
  it("never accepts a successful or failed attempt belonging to another invoice", async () => {
    for (const status of ["succeeded", "failed"]) {
      get.mockResolvedValueOnce({
        data: { ...intent, status, invoiceId: "13" },
      });
      await expect(billing.confirmInvoicePayment(input)).resolves.toMatchObject(
        { state: "delayed" },
      );
    }
    expect(get).toHaveBeenCalledTimes(2);
    expect(post).not.toHaveBeenCalled();
  });
  it("requires a new customer decision after stale or unavailable checkout", async () => {
    for (const status of [422, 503]) {
      const error = new MobileApiError("VALIDATION_FAILED", "Rejected", {status});
      get.mockResolvedValueOnce({data: null}).mockRejectedValueOnce(error);
      await expect(billing.confirmInvoicePayment(input)).rejects.toBe(error);
    }
    expect(post).not.toHaveBeenCalled();
    expect(stored.size).toBe(0);
  });
  it("blocks unsupported wallet writes", async () => {
    await expect(billing.topUpWallet(250, input.mobileMoney)).rejects.toThrow(
      "unavailable",
    );
    await expect(
      billing.confirmInvoicePayment({ ...input, method: "wallet" }),
    ).rejects.toThrow("disabled");
    expect(post).not.toHaveBeenCalled();
  });
  it("checks the exact payable total before creating a mobile money intent", async () => {
    get
      .mockResolvedValueOnce({ data: null })
      .mockResolvedValueOnce({ data: checkout });
    post.mockResolvedValue({ data: intent });
    await expect(billing.confirmInvoicePayment(input)).resolves.toMatchObject({
      state: "delayed",
      intentId: intent.id,
    });
    expect(get).toHaveBeenCalledWith("/api/v1/payments/invoices/12/checkout");
    expect(post).toHaveBeenCalledWith("/api/v1/payments/intents", {
      invoiceId: 12,
      method: "mobile-money",
      phone: input.mobileMoney.phone,
      network: "mtn",
      idempotencyKey: requestId,
    }, {headers: {"Idempotency-Key": requestId}});
  });
  it("rejects changed totals, wrong currency, wrong invoice and unavailable methods", async () => {
    for (const patch of [
      { amount: { ...amount, amountMinor: 2001 } },
      { amount: { ...amount, currency: "USD" } },
      { invoiceId: "13" },
      { methods: ["card"] },
      { mobileMoneyNetworks: ["airtel", "zamtel"] },
      { mobileMoneyNetworks: [] },
    ]) {
      get
        .mockResolvedValueOnce({ data: null })
        .mockResolvedValueOnce({ data: { ...checkout, ...patch } });
      await expect(billing.confirmInvoicePayment(input)).rejects.toThrow();
    }
    get.mockResolvedValue({ data: null });
    await expect(
      billing.confirmInvoicePayment({ ...input, mobileMoney: undefined }),
    ).rejects.toThrow("mobile money number");
    expect(post).not.toHaveBeenCalled();
  });
  it("recovers open attempts and never collects on status check, even after timeouts", async () => {
    for (const status of [
      "processing",
      "review",
      "requires_action",
      "unknown",
    ]) {
      get.mockResolvedValue({ data: { ...intent, status } });
      await expect(billing.confirmInvoicePayment(input)).resolves.toMatchObject(
        { state: "delayed" },
      );
    }
    get.mockResolvedValue({ data: null });
    await expect(
      billing.confirmInvoicePayment({ ...input, checkOnly: true }),
    ).resolves.toMatchObject({ state: "delayed" });
    get.mockRejectedValue(Error("timeout"));
    await expect(billing.confirmInvoicePayment(input)).resolves.toMatchObject({
      state: "delayed",
    });
    expect(post).not.toHaveBeenCalled();
  });
  it("confirms only matching success and checks the original reference", async () => {
    for (const patch of [
      { id: "another" },
      { amount: null },
      { amount: { ...amount, amountMinor: 1 } },
      { method: "card" },
      {},
    ]) {
      get
        .mockResolvedValue({
          data: { id: "12", status: "paid", total: amount },
        })
        .mockResolvedValueOnce({
          data: { ...intent, status: "succeeded", ...patch },
        });
      await expect(
        billing.confirmInvoicePayment({ ...input, intentId: intent.id }),
      ).resolves.toMatchObject({
        state: Object.keys(patch).length ? "delayed" : "confirmed",
      });
    }
    expect(get).toHaveBeenCalledWith("/api/v1/payments/intents/intent-1");
    expect(post).not.toHaveBeenCalled();
  });
  it("waits for allocation even when the provider reports success", async () => {
    get
      .mockResolvedValueOnce({ data: { ...intent, status: "succeeded" } })
      .mockResolvedValueOnce({
        data: { id: "12", total: amount, status: "unpaid" },
      });
    await expect(billing.confirmInvoicePayment(input)).resolves.toMatchObject({
      state: "delayed",
      intentId: intent.id,
    });
    expect(post).not.toHaveBeenCalled();
  });
  it("keeps a lost collection response unresolved and checks without a second POST", async () => {
    get
      .mockResolvedValueOnce({ data: null })
      .mockResolvedValueOnce({ data: checkout })
      .mockResolvedValueOnce({ data: intent });
    post.mockRejectedValue(Error("timeout"));
    await expect(billing.confirmInvoicePayment(input)).resolves.toMatchObject({
      state: "delayed",
    });
    await expect(
      billing.confirmInvoicePayment({ ...input, checkOnly: true }),
    ).resolves.toMatchObject({ intentId: intent.id });
    expect(post).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith("/api/v1/payments/invoices/12/requests/" + requestId);
  });
  it("blocks saving or paying with a bank card", async () => {
    await expect(billing.savePaymentMethod("card")).rejects.toThrow("disabled");
    await expect(
      billing.confirmInvoicePayment({
        invoice,
        method: "card",
        walletBalance: 0,
      }),
    ).rejects.toThrow("disabled");
    expect(post).not.toHaveBeenCalled();
  });
  it("saves the entered mobile money details", async () => {
    post.mockResolvedValue({ data: { id: "m-1", method: "mobile" } });
    await billing.savePaymentMethod("mobile", {
      phone: "+260971234567",
      provider: "Airtel",
    });
    expect(post).toHaveBeenCalledWith(
      "/api/v1/payment-methods",
      expect.objectContaining({
        phone: "+260971234567",
        provider: "Airtel",
        detail: "Airtel · +260971234567",
      }),
    );
  });
});
