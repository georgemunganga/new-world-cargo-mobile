const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const root = require("node:path").resolve(process.argv[2] || ".");
// Transport, storage, provider, staff actions and server responses are simulated. Use trusted source checkouts only.
function adapter(file, symbol) {
  const path = root + "/customer/src/infrastructure/laravel/" + file + ".ts";
  const code = require("node:module")
    .stripTypeScriptTypes(fs.readFileSync(path, "utf8"))
    .replace(/^import .*;$/gm, "")
    .replace(/^export /gm, "");
  return vm.runInNewContext(code + "\n" + symbol, {
    apiClient,
    AsyncStorage,
    MobileApiError: class extends Error {},
  });
}
const store = new Map(),
  AsyncStorage = {
    getItem: (k) => store.get(k),
    setItem: async (k, v) => store.set(k, v),
    removeItem: async (k) => store.delete(k),
  };
let intent = null,
  charges = 0,
  revision = 1,
  state = "agent_offer",
  confirmations = 0;
const amount = { currency: "ZMW", amountMinor: 5000 },
  invoiceId = "63";
const apiClient = {
  async get(url) {
    if (url === "/api/v1/payments/invoices/63/intent") return { data: intent };
    if (url === "/api/v1/payments/invoices/63/checkout")
      return { data: { invoiceId, amount, methods: ["mobile-money"] } };
    if (url === "/api/v1/payments/intents/attempt") return { data: intent };
    if (url === "/api/v1/invoices/63")
      return { data: { id: invoiceId, status: "paid", total: amount } };
    throw Error(url);
  },
  async post(url, b) {
    if (url === "/api/v1/shipment-drafts") return { data: { id: "39" } };
    if (url === "/api/v1/shipment-drafts/39/submit")
      return { data: { id: 21 } };
    if (url === "/api/v1/payments/intents") {
      assert.equal(b.invoiceId, 63);
      assert.equal(b.method, "mobile-money");
      assert.equal(b.amount, undefined);
      charges++;
      intent = {
        id: "attempt",
        invoiceId,
        amount,
        method: b.method,
        status: "processing",
      };
      throw Error("Lost response");
    }
    assert.equal(url, "/api/v1/mobile/customer/assignments/9/confirm");
    assert.equal(b.revision, 7);
    assert.equal(b.received, true);
    if (state === "awaiting_customer") {
      confirmations++;
      state = "delivered";
      throw Error("Lost receipt");
    }
    assert.equal(state, "delivered");
    return {
      data: {
        assignmentId: 9,
        actor: "customer",
        revision: revision + 1,
        action: "confirm",
        state,
        receipt: "R9",
      },
    };
  },
};
(async () => {
  const submit = adapter("local-submission", "submitLocal");
  const booking = await submit(
    {
      service: "local",
      pickup: { city: "Lusaka" },
      destination: { city: "Lusaka" },
    },
    "buyer",
  );
  assert.equal(booking.data.id, 21);
  assert.equal(store.size, 0);
  const billing = adapter(
    "laravel-billing-actions-adapter",
    "laravelBillingActionsRepository",
  );
  const args = {
    invoice: { id: invoiceId, amount: { amount: 50, currencyCode: "ZMW" } },
    method: "mobile",
    requestId: require("node:crypto").randomUUID(),
    mobileMoney: { phone: "+260970000000" },
  };
  assert.equal(await billing.hasInvoiceAttempt(invoiceId), false);
  assert.equal((await billing.confirmInvoicePayment(args)).state, "delayed");
  assert.equal(await billing.hasInvoiceAttempt(invoiceId), true);
  assert.equal((await billing.confirmInvoicePayment(args)).state, "delayed");
  intent.status = "succeeded";
  assert.equal(
    (
      await billing.confirmInvoicePayment({
        ...args,
        checkOnly: true,
        intentId: intent.id,
      })
    ).state,
    "confirmed",
  );
  assert.equal(charges, 1);
  console.log(
    "PASS draft, submission, lost payment response, recovery and allocation",
  );
  const route = [
    ["agent", "accept", "driver_offer"],
    ["driver", "accept", "assigned"],
    ["agent", "collect", "collected"],
    ["agent", "release", "handover"],
    ["driver", "receive", "in_transit"],
    ["driver", "present", "awaiting_customer"],
  ];
  for (const [role, action, next] of route) {
    const { dispatchApi, manifestItem, actionRequest } = require(
      root + "/" + role + "/src/infrastructure/auth/dispatch",
    );
    const feeMinor = role === "agent" ? 50 : 70;
    const item = manifestItem(role, {
      id: 9,
      revision,
      shipmentId: 21,
      state,
      actions: [action, "collect_cash", "confirm"],
      floatQuote: { termsId: 3, currency: "ZMW", feeMinor },
    });
    assert.deepEqual(item.actions, [action]);
    assert.throws(() => actionRequest(role, item, "confirm"));
    const send = dispatchApi(role, async (url, b, token, method) => {
      assert.equal(url, "/mobile/" + role + "/assignments/9/actions");
      assert.equal(method, "POST");
      assert.equal(b.revision, revision);
      assert.equal(b.action, action);
      if (action === "accept")
        assert.deepEqual(b.float, { termsId: 3, feeMinor });
      else assert.equal(b.reference, "PK-21");
      return {
        status: 200,
        json: {
          data: {
            assignmentId: 9,
            actor: role,
            revision: revision + 1,
            state: next,
            receipt: "R" + revision,
            action,
          },
        },
      };
    });
    const event = await send("test-" + role, {
      kind: "action",
      item,
      action,
      reference: "PK-21",
    });
    state = event.state;
    revision = event.revision;
    console.log("PASS", role, action, state, revision);
  }
  const proof = { id: 9, revision, shipmentId: 21, code: "PK-21" };
  const confirm = adapter("customer-dashboard", "confirmReceipt");
  await assert.rejects(confirm(proof), /Lost receipt/);
  assert.equal((await confirm(proof)).receipt, "R9");
  assert.equal(confirmations, 1);
  console.log("PASS same-revision customer confirmation replay", state);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
