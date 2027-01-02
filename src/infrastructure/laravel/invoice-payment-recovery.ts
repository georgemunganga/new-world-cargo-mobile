import type {
  ConfirmInvoicePaymentInput,
  ConfirmInvoicePaymentResult,
  InvoicePaymentSession,
} from "@/src/domain/billing";

type PortalMoney = { currency?: string; amountMinor?: number | string };
type Intent = {
  invoiceId?: string;
  id?: string;
  status?: string;
  amount?: PortalMoney;
  method?: string;
  canRetry?: boolean;
};
type Checkout = { invoiceId?: string; amount?: PortalMoney; methods?: string[]; mobileMoneyNetworks?: string[] };
type Invoice = { id?: string; status?: string; total?: PortalMoney; paidAt?: string };
type Response<T> = { data: T };
type Api = {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body: unknown, options?: { headers?: Record<string, string> }): Promise<T>;
};
export type PaymentMarkerStore = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
  // Native single-process locking is below; web may additionally serialize tabs.
  exclusive?<T>(key: string, task: () => Promise<T>): Promise<T>;
};
type Marker = {
  version: 1;
  invoiceId: string;
  amountMinor: number;
  requestId?: string;
  intentId?: string;
};

const positiveId = (value: unknown): value is string =>
  typeof value === "string" && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
const uuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const validIntent = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9-]{1,128}$/i.test(value);
const positiveMinor = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
const norm = (value: unknown) => typeof value === "string" ? value.trim().toLowerCase() : "";
const locks = new Set<string>();

export function paymentStateFromProvider(status?: string): ConfirmInvoicePaymentResult["state"] {
  const value = norm(status);
  if (["succeeded", "confirmed", "completed"].includes(value)) return "confirmed";
  if (value === "failed") return "failed";
  return "delayed";
}

function checkedMarker(value: unknown, invoiceId: string): Marker {
  const m = value as Marker;
  if (!m || m.version !== 1 || m.invoiceId !== invoiceId || !positiveMinor(m.amountMinor) ||
      (!uuid(m.requestId) && !validIntent(m.intentId)) ||
      (m.requestId !== undefined && !uuid(m.requestId)) ||
      (m.intentId !== undefined && !validIntent(m.intentId))) {
    throw Error("Payment recovery storage could not be verified. Contact your branch.");
  }
  return { version: 1, invoiceId, amountMinor: m.amountMinor,
    ...(m.requestId ? {requestId: m.requestId} : {}), ...(m.intentId ? {intentId: m.intentId} : {}) };
}

export function createInvoicePaymentRecovery(api: Api, store: PaymentMarkerStore, scope: string) {
  // Encoding every character avoids collisions between different API origins.
  const namespace = Array.from(scope, c => c.charCodeAt(0).toString(16).padStart(4, "0")).join("");
  const base = (invoiceId: string) => "/api/v1/payments/invoices/" + invoiceId;
  const delayed = (intentId?: string): ConfirmInvoicePaymentResult => ({ state: "delayed", ...(intentId ? {intentId} : {}) });
  function key(invoiceId: string, session?: InvoicePaymentSession) {
    if (!positiveId(invoiceId) || !positiveId(session?.accountId) || !namespace)
      throw Error("Sign in and select an invoice before checking payment.");
    return "nwc.invoice-payment.v1." + namespace + "." + session.accountId + "." + invoiceId;
  }
  function active(session?: InvoicePaymentSession) {
    if (!session || session.isActive?.() === false) throw Error("Payment session ended.");
  }
  async function load(k: string, invoiceId: string): Promise<Marker | undefined> {
    const raw = await store.getItemAsync(k);
    return raw === null ? undefined : checkedMarker(JSON.parse(raw), invoiceId);
  }
  async function save(k: string, marker: Marker) {
    await store.setItemAsync(k, JSON.stringify(checkedMarker(marker, marker.invoiceId)));
  }
  const matches = (money: PortalMoney | undefined, minor: number) =>
    money?.currency === "ZMW" && money.amountMinor === minor;
  const matchesIntent = (intent: Intent | null | undefined, invoiceId: string, minor: number, intentId?: string): intent is Intent & {id: string} =>
    !!intent && validIntent(intent.id) && intent.invoiceId === invoiceId &&
    (!intentId || intent.id === intentId) && norm(intent.method) === "mobile-money" && matches(intent.amount, minor);

  async function hasInvoiceAttempt(invoiceId: string, session?: InvoicePaymentSession): Promise<boolean> {
    active(session);
    const k = key(invoiceId, session);
    if (locks.has(k)) return true;
    const marker = await load(k, invoiceId);
    active(session);
    if (marker) return true;
    const {data} = await api.get<Response<Intent | null>>(base(invoiceId) + "/intent");
    active(session);
    // A malformed response never authorizes a new payment.
    return data !== null && !(data && validIntent(data.id) && data.invoiceId === invoiceId &&
      paymentStateFromProvider(data.status) === "failed" && data.canRetry === true && norm(data.method) === "mobile-money" &&
      data.amount?.currency === "ZMW" && positiveMinor(data.amount.amountMinor));
  }

  async function confirm(input: ConfirmInvoicePaymentInput): Promise<ConfirmInvoicePaymentResult> {
    if (input.method !== "mobile") throw Error("This payment method is disabled.");
    const {invoice, session} = input;
    const invoiceId = invoice.id;
    const k = key(invoiceId, session);
    if (locks.has(k)) return delayed();
    locks.add(k);
    try {
      const run = async (): Promise<ConfirmInvoicePaymentResult> => {
        active(session);
        let marker: Marker | undefined;
        try { marker = await load(k, invoiceId); }
        catch { return delayed(); } // No storage, no collection.
        active(session);
        // Stored amount is the original request, not a refreshed invoice's total.
        const minor = marker?.amountMinor ?? Math.round(invoice.amount.amount * 100);
        if (!positiveMinor(minor) || (!marker && invoice.amount.currencyCode !== "ZMW"))
          throw Error("Check the invoice currency and amount with your branch.");

        let intent: Intent | null | undefined;
        const knownId = marker?.intentId ?? (!marker ? input.intentId : undefined);
        if (knownId && !validIntent(knownId)) return delayed();
        // Key-only recovery is exact. Never fall back to the latest attempt,
        // which may be an older failed request or a different concurrent one.
        const path = knownId
          ? "/api/v1/payments/intents/" + encodeURIComponent(knownId)
          : marker?.requestId
            ? base(invoiceId) + "/requests/" + encodeURIComponent(marker.requestId)
            : base(invoiceId) + "/intent";
        try {
          intent = (await api.get<Response<Intent | null>>(path)).data;
          active(session);
        } catch { return delayed(knownId); }

        if (!marker && !knownId && !input.checkOnly &&
            (intent === null || (matchesIntent(intent, invoiceId, minor) &&
              paymentStateFromProvider(intent.status) === "failed" && intent.canRetry === true))) {
          // Nothing was sent yet; preflight failures may safely ask for review.
          const phone = input.mobileMoney?.phone;
          if (!phone || !/^\+260[79]\d{8}$/.test(phone))
            throw Error("Enter a Zambian mobile money number.");
          if (!uuid(input.requestId)) throw Error("Review the invoice before paying.");
          const {data: checkout} = await api.get<Response<Checkout>>(base(invoiceId) + "/checkout");
          active(session);
          if (!checkout || checkout.invoiceId !== invoiceId || !matches(checkout.amount, minor) ||
              !Array.isArray(checkout.methods) || !checkout.methods.includes("mobile-money"))
            throw Error("Refresh this invoice or contact your branch before paying.");
          const network = input.mobileMoney?.provider?.toLowerCase();
          const available = checkout.mobileMoneyNetworks;
          if (!network || !["mtn", "airtel", "zamtel"].includes(network) ||
              (available !== undefined && (!Array.isArray(available) || !available.includes(network))))
            throw Error("Choose an available mobile money network.");
          marker = {version: 1, invoiceId, amountMinor: minor, requestId: input.requestId};
          // The durable write MUST complete before the only collection POST.
          // If storage writes fail (even ambiguously), never send the request.
          try { await save(k, marker); }
          catch { return delayed(); }
          try {
            active(session);
            intent = (await api.post<Response<Intent>>("/api/v1/payments/intents", {
              invoiceId: Number(invoiceId), method: "mobile-money", phone, network,
              idempotencyKey: marker.requestId,
            }, {headers: {"Idempotency-Key": marker.requestId!}})).data;
            active(session);
          } catch { return delayed(); } // Any POST failure may be after acceptance.
        }
        if (!matchesIntent(intent, invoiceId, minor, knownId)) return delayed(knownId);
        active(session);
        // Keep the exact reference even for a pre-existing intent recovered
        // from another device. Never store a payer phone, auth token or response.
        marker = {version: 1, invoiceId, amountMinor: minor, ...(marker?.requestId ? {requestId: marker.requestId} : {}), intentId: intent.id};
        try { await save(k, marker); }
        catch { return delayed(intent.id); }
        const state = paymentStateFromProvider(intent.status);
        if (state === "delayed" || (state === "failed" && intent.canRetry !== true)) return delayed(intent.id);

        // A final provider response alone is not an invoice allocation. Also
        // verify the owner-scoped invoice. Auth user IDs and shipment client IDs differ.
        let bill: Invoice;
        try {
          bill = (await api.get<Response<Invoice>>("/api/v1/invoices/" + invoiceId)).data;
          active(session);
        } catch { return delayed(intent.id); }
        if (!bill || bill.id !== invoiceId || !matches(bill.total, minor) ||
              norm(bill.status) !== (state === "confirmed" ? "paid" : "unpaid")) {
          return delayed(intent.id);
        }
        try { await store.deleteItemAsync(k); }
        catch { return delayed(intent.id); }
        return {state, intentId: intent.id, paymentMethodLabel: "Mobile money", paidAt: state === "confirmed" ? bill.paidAt : undefined};
      };
      if (!store.exclusive) return await run();
      let entered = false;
      try {
        return await store.exclusive(k, () => { entered = true; return run(); });
      } catch (error) {
        if (!entered) return delayed();
        throw error;
      }
    } finally {
      locks.delete(k);
    }
  }
  return { hasInvoiceAttempt, confirm };
}
