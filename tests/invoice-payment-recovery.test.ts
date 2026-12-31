import { describe, expect, it, vi } from "vitest";
import {createInvoicePaymentRecovery, paymentStateFromProvider, type PaymentMarkerStore} from "../src/infrastructure/laravel/invoice-payment-recovery";
import type {ConfirmInvoicePaymentInput} from "../src/domain/billing";
import {MobileApiError} from "../src/infrastructure/api/errors";

const requestId = "12345678-1234-4321-8234-123456789012";
const newKey = "abcdefab-1234-4321-a234-123456789012";
const amount = {currency: "ZMW", amountMinor: 2000};
const invoice = {id: "12", reference: "INV-12", amount: {amount: 20, currencyCode: "ZMW", formatted: "K20"}};
const input: ConfirmInvoicePaymentInput = {invoice, method: "mobile", walletBalance: 0, requestId,
  mobileMoney: {phone: "+260971234567", provider: "MTN"}, session: {accountId: "7"}};
const root = "/api/v1/payments/invoices/12";
const requestPath = root + "/requests/" + requestId;
const intent = {id: "intent-1", invoiceId: "12", method: "mobile-money", amount, status: "processing", canRetry: false};
const checkout = {invoiceId: "12", amount, methods: ["mobile-money"]};
const bill = {id: "12", total: amount, status: "paid", paidAt: "2026-12-31T10:30:00Z", customerId: "9201"};
function harness() {
  const rows = new Map<string, string>();
  const store: PaymentMarkerStore = {
    getItemAsync: vi.fn(async (key: string) => rows.get(key) ?? null),
    setItemAsync: vi.fn(async (key: string, value: string) => { rows.set(key, value); }),
    deleteItemAsync: vi.fn(async (key: string) => { rows.delete(key); }),
  };
  const get = vi.fn(), post = vi.fn();
  // Transport fixtures are explicitly typed per request at the service boundary.
  const api = {get, post};
  const restart = (scope = "https://staging.invalid/api/v1") => createInvoicePaymentRecovery(api, store, scope);
  const service = restart();
  const prepare = () => get.mockResolvedValueOnce({data: null}).mockResolvedValueOnce({data: checkout});
  const snapshot = () => JSON.parse([...rows.values()][0] ?? "null");
  const lost = async () => {
    prepare();
    post.mockRejectedValueOnce(new Error("response lost after acceptance"));
    await expect(service.confirm(input)).resolves.toMatchObject({state: "delayed"});
    expect(snapshot()).toEqual({version: 1, invoiceId: "12", amountMinor: 2000, requestId});
  };
  return {rows, store, get, post, restart, service, prepare, snapshot, lost};
}

describe("P0.2 durable payment operation", () => {
  it("records the stable UUID before the only collection POST; does not store payer data", async () => {
    const h = harness(); h.prepare();
    h.post.mockImplementationOnce(async (_path, body, options) => {
      expect(h.snapshot()).toEqual({version: 1, invoiceId: "12", amountMinor: 2000, requestId});
      expect(body).toMatchObject({invoiceId: 12, idempotencyKey: requestId});
      expect(options.headers["Idempotency-Key"]).toBe(requestId);
      expect(JSON.stringify([...h.rows.values()])).not.toContain(input.mobileMoney!.phone);
      return {data: intent};
    });
    await expect(h.service.confirm(input)).resolves.toMatchObject({state: "delayed", intentId: intent.id});
    expect(h.snapshot().intentId).toBe(intent.id);
    expect(h.post).toHaveBeenCalledTimes(1);
  });
  it("deduplicates rapid taps even before async persistence completes", async () => {
    const h = harness(); h.prepare();
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    h.post.mockImplementationOnce(async () => { await pending; return {data: intent}; });
    const first = h.service.confirm(input);
    const taps = await Promise.all(Array.from({length: 100}, () => h.service.confirm({...input, requestId: newKey})));
    expect(taps.every(x => x.state === "delayed")).toBe(true);
    expect(await h.service.hasInvoiceAttempt(invoice.id, input.session)).toBe(true);
    release(); await first;
    expect(h.post).toHaveBeenCalledTimes(1);
  });
  it("restarts after a lost response, ignores a freshly generated key and retrieves the exact intent", async () => {
    const h = harness(); await h.lost();
    expect(await h.restart().hasInvoiceAttempt("12", input.session)).toBe(true);
    h.get.mockResolvedValueOnce({data: intent});
    await expect(h.restart().confirm({...input, requestId: newKey, mobileMoney: undefined})).resolves.toMatchObject({state: "delayed", intentId: intent.id});
    expect(h.get).toHaveBeenLastCalledWith(requestPath);
    expect(h.snapshot()).toEqual({version: 1, invoiceId: "12", amountMinor: 2000, requestId, intentId: intent.id});
    h.get.mockResolvedValueOnce({data: intent});
    await h.restart().confirm({...input, checkOnly: true});
    expect(h.get).toHaveBeenLastCalledWith("/api/v1/payments/intents/intent-1");
    expect(h.post).toHaveBeenCalledTimes(1);
  });
  it.each([null, undefined, {id: "old-failed", invoiceId: "99", amount, method: "mobile-money", status: "failed"}])("an absent/mismatched request result does not authorize a fresh POST", async data => {
    const h = harness(); await h.lost();
    h.get.mockResolvedValue({data});
    for (const checkOnly of [true, false]) {
      await expect(h.restart().confirm({...input, checkOnly, requestId: newKey})).resolves.toMatchObject({state: "delayed"});
      expect(h.get).toHaveBeenLastCalledWith(requestPath);
    }
    expect(h.snapshot().requestId).toBe(requestId);
    expect(h.post).toHaveBeenCalledTimes(1);
  });
  it.each([new Error("timeout"), new MobileApiError("SERVER_ERROR", "503", {status: 503}), new MobileApiError("VALIDATION_FAILED", "422", {status: 422}), new MobileApiError("UNAUTHENTICATED", "401", {status: 401})])("treats any post-submission transport error as indeterminate", async error => {
    const h = harness(); h.prepare(); h.post.mockRejectedValue(error);
    await expect(h.service.confirm(input)).resolves.toMatchObject({state: "delayed"});
    expect(h.snapshot().requestId).toBe(requestId);
    h.get.mockResolvedValue({data: null});
    await h.restart().confirm({...input, requestId: newKey});
    expect(h.post).toHaveBeenCalledTimes(1);
    expect(h.get).toHaveBeenLastCalledWith(requestPath);
  });
  it.each(["pending","PROCESSING","requires_action"," REVIEW ","Unknown","cancelled","expired","",undefined])("never permits payment again for an uncertain status: %s", async status => {
    const h = harness(); await h.lost();
    h.get.mockResolvedValue({data: {...intent, status}});
    await expect(h.restart().confirm(input)).resolves.toMatchObject({state: "delayed"});
    expect(h.rows.size).toBe(1);
    expect(h.post).toHaveBeenCalledTimes(1);
    expect(paymentStateFromProvider(status)).toBe("delayed");
  });
  it("requires the exact final successful intent and matching allocated invoice, even after restart", async () => {
    const h = harness(); await h.lost();
    const successful = {...intent, status: " SUCCEEDED "};
    h.get.mockResolvedValueOnce({data: successful}).mockResolvedValueOnce({data: {...bill, status: "unpaid"}});
    await expect(h.restart().confirm({...input, checkOnly: true})).resolves.toMatchObject({state: "delayed"});
    expect(h.snapshot().intentId).toBe(intent.id);
    h.get.mockResolvedValueOnce({data: {...successful, id: "another"}}); // Never replace an exact stored intent.
    await expect(h.restart().confirm(input)).resolves.toMatchObject({state: "delayed"});
    h.get.mockResolvedValueOnce({data: successful}).mockResolvedValueOnce({data: {...bill, total: {...amount, amountMinor: 1999}}});
    await expect(h.restart().confirm(input)).resolves.toMatchObject({state: "delayed"});
    h.get.mockResolvedValueOnce({data: successful}).mockResolvedValueOnce({data: bill});
    await expect(h.restart().confirm(input)).resolves.toMatchObject({state: "confirmed", paidAt: bill.paidAt, intentId: intent.id});
    expect(h.rows.size).toBe(0);
    expect(h.post).toHaveBeenCalledTimes(1);
  });
  it("only a matched failed intent plus unpaid invoice can release the marker for a new explicit decision", async () => {
    const h = harness(); await h.lost();
    const failed = {...intent, status: " FAILED ", canRetry: true};
    h.get.mockResolvedValueOnce({data: {...failed, canRetry: false}});
    await expect(h.restart().confirm(input)).resolves.toMatchObject({state: "delayed"});
    h.get.mockResolvedValueOnce({data: failed}).mockResolvedValueOnce({data: {...bill, status: "paid"}});
    await expect(h.restart().confirm(input)).resolves.toMatchObject({state: "delayed"});
    h.get.mockResolvedValueOnce({data: failed}).mockResolvedValueOnce({data: {...bill, status: "unpaid"}});
    await expect(h.restart().confirm({...input, requestId: newKey})).resolves.toMatchObject({state: "failed"});
    expect(h.rows.size).toBe(0);
    expect(h.post).toHaveBeenCalledTimes(1);
    h.get.mockResolvedValueOnce({data: failed}).mockResolvedValueOnce({data: checkout});
    h.post.mockResolvedValueOnce({data: {...intent, id: "intent-2"}});
    await h.restart().confirm({...input, requestId: newKey});
    expect(h.snapshot().requestId).toBe(newKey);
    expect(h.post).toHaveBeenCalledTimes(2);
  });
  it("checks the original amount after an invoice refresh changes its total", async () => {
    const h = harness(); await h.lost();
    const changed = {...input, invoice: {...invoice, amount: {...invoice.amount, amount: 50}}};
    h.get.mockResolvedValueOnce({data: {...intent, status: "succeeded"}}).mockResolvedValueOnce({data: bill});
    await expect(h.restart().confirm(changed)).resolves.toMatchObject({state: "confirmed"});
    expect(h.post).toHaveBeenCalledTimes(1);
  });
  it("isolates identities and environments, and retains the original account record after logout", async () => {
    const h = harness(); await h.lost();
    h.get.mockResolvedValue({data: null});
    expect(await h.restart().hasInvoiceAttempt("12", {accountId: "8"})).toBe(false);
    expect(await h.restart("https://production.invalid/api/v1").hasInvoiceAttempt("12", input.session)).toBe(false);
    expect(await h.restart().hasInvoiceAttempt("12", input.session)).toBe(true);
    const different = {...input, session: {accountId: "8"}, checkOnly: true};
    await h.restart().confirm(different);
    expect(h.get).toHaveBeenLastCalledWith(root + "/intent");
    expect(h.rows.size).toBe(1);
  });
  it("does not start a collection if storage is corrupt, inaccessible or fails to persist", async () => {
    const h = harness();
    vi.mocked(h.store.getItemAsync).mockRejectedValueOnce(Error("unavailable"));
    await expect(h.service.confirm(input)).resolves.toMatchObject({state: "delayed"});
    vi.mocked(h.store.getItemAsync).mockResolvedValueOnce("{corrupt");
    await expect(h.service.confirm(input)).resolves.toMatchObject({state: "delayed"});
    h.prepare();
    vi.mocked(h.store.setItemAsync).mockRejectedValueOnce(Error("storage full"));
    await expect(h.service.confirm(input)).resolves.toMatchObject({state: "delayed"});
    expect(h.post).not.toHaveBeenCalled();
  });
  it("retains the key if the intent reference write or final cleanup fails", async () => {
    const h = harness(); await h.lost();
    h.get.mockResolvedValueOnce({data: intent});
    vi.mocked(h.store.setItemAsync).mockRejectedValueOnce(Error("write failed"));
    await h.restart().confirm(input);
    expect(h.snapshot()).toEqual({version: 1, invoiceId: "12", amountMinor: 2000, requestId});
    h.get.mockResolvedValueOnce({data: {...intent, status: "succeeded"}}).mockResolvedValueOnce({data: bill});
    vi.mocked(h.store.deleteItemAsync).mockRejectedValueOnce(Error("delete failed"));
    await expect(h.restart().confirm(input)).resolves.toMatchObject({state: "delayed"});
    expect(h.snapshot().intentId).toBe(intent.id);
    expect(h.post).toHaveBeenCalledTimes(1);
  });
  it("stops a payment if the session changes during the preflight or durable write", async () => {
    const h = harness(); let active = true;
    const current = {...input, session: {accountId: "7", isActive: () => active}};
    h.get.mockResolvedValueOnce({data: null}).mockImplementationOnce(async () => { active = false; return {data: checkout}; });
    await expect(h.service.confirm(current)).rejects.toThrow("session ended");
    expect(h.post).not.toHaveBeenCalled();
    active = true; h.prepare();
    vi.mocked(h.store.setItemAsync).mockImplementationOnce(async (k,v) => { h.rows.set(k,v); active = false; });
    await expect(h.service.confirm(current)).resolves.toMatchObject({state: "delayed"});
    expect(h.post).not.toHaveBeenCalled();
    expect(h.snapshot().requestId).toBe(requestId);
  });
  it("blocks missing identity or request UUID and invalid totals before POST", async () => {
    const h = harness();
    await expect(h.service.confirm({...input, session: undefined})).rejects.toThrow("Sign in");
    await expect(h.service.confirm({...input, invoice: {...invoice, amount: {...invoice.amount, amount: 0}}})).rejects.toThrow("amount");
    h.get.mockResolvedValueOnce({data: null});
    await expect(h.service.confirm({...input, requestId: "bad-key"})).rejects.toThrow("Review");
    expect(h.post).not.toHaveBeenCalled();
  });
  it("uses existing invoice intent without creating; verifies status by exact ID thereafter", async () => {
    const h = harness(); h.get.mockResolvedValueOnce({data: intent});
    await expect(h.service.confirm(input)).resolves.toMatchObject({state: "delayed", intentId: intent.id});
    expect(h.snapshot()).toEqual({version: 1, invoiceId: "12", amountMinor: 2000, intentId: intent.id});
    h.get.mockResolvedValueOnce({data: intent});
    await h.restart().confirm({...input, checkOnly: true});
    expect(h.get).toHaveBeenLastCalledWith("/api/v1/payments/intents/intent-1");
    expect(h.post).not.toHaveBeenCalled();
  });
});

describe("Milestone 4 payment and custody safety", () => {
  it.each([undefined, null, false, "true", 1])("requires an affirmative boolean retry authorization: %s", async canRetry => {
    const failed = {...intent, status: "failed", canRetry};
    const clean = harness();
    clean.get.mockResolvedValue({data: failed});
    expect(await clean.service.hasInvoiceAttempt("12", input.session)).toBe(true);
    await expect(clean.service.confirm(input)).resolves.toMatchObject({state: "delayed"});
    expect(clean.post).not.toHaveBeenCalled();
    const interrupted = harness(); await interrupted.lost();
    interrupted.get.mockResolvedValue({data: failed});
    await expect(interrupted.restart().confirm({...input, checkOnly: true})).resolves.toMatchObject({state: "delayed"});
    expect(interrupted.rows.size).toBe(1);
    expect(interrupted.post).toHaveBeenCalledTimes(1);
  });
  it.each([{currency: "USD", amountMinor: 2000}, {currency: "ZMW", amountMinor: "2000"}, {currency: "ZMW", amountMinor: 0}])("does not advertise retry for malformed failed intent money", async invalidAmount => {
    const h = harness();
    h.get.mockResolvedValue({data: {...intent, status: "failed", canRetry: true, amount: invalidAmount}});
    expect(await h.service.hasInvoiceAttempt("12", input.session)).toBe(true);
    await expect(h.service.confirm(input)).resolves.toMatchObject({state: "delayed"});
    expect(h.post).not.toHaveBeenCalled();
  });
});
