// Run only on trusted source. See docs/nwc/phase-4.md for isolated dependencies.
const deps = require("node:module").createRequire(
  require("node:path").resolve(process.argv[2], "package.json"),
);
const React = deps("react"),
  { act, create } = deps("react-test-renderer"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  { transformSync } = deps("esbuild");
function component(file, mocks) {
  const { code } = transformSync(fs.readFileSync(file, "utf8"), {
    format: "cjs",
    loader: "tsx",
    jsx: "automatic",
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", code)(
    (k) => (k.startsWith("react/") || k === "react" ? deps(k) : mocks[k]),
    module,
    module.exports,
  );
  return module.exports.default;
}
async function test(role) {
  let cb,
    ui,
    dialog,
    stored = {},
    calls = [],
    state = "delayed";
  const id = "12345678-1234-4321-8234-123456789012";
  const native = {
    TextInput: "Input",
    Platform: { OS: "android" },
    AppState: {
      addEventListener: (e, f) => {
        cb = f;
        return {
          remove() {
            cb = null;
          },
        };
      },
    },
  };
  const mocks = {
    "react-native": native,
    expo: { uuid: { v4: () => id } },
    "expo-secure-store": {
      getItemAsync: async (k) => stored[k],
      setItemAsync: async (k, v) => (stored[k] = v),
      deleteItemAsync: async (k) => delete stored[k],
    },
    "../../shared/ui/ui": {
      Btn: "Button",
      Card: "Card",
      KV: "KV",
      Hint: "Hint",
      T: "T",
    },
    "../../shared/ui/app-feedback": {
      useAppToast: () => ({
        confirm: (...args) => (dialog = args),
        error: assert.fail,
      }),
    },
  };
  if (role === "customer") {
    const Status = component(
      "customer/src/features/billing/screens/bills/payment-status-screen.tsx",
      {
        ...mocks,
        "@react-navigation/native": {
          useFocusEffect: (fn) => React.useEffect(fn, [fn]),
        },
        "@/src/infrastructure/config/feature-flags": {
          featureFlags: { useLaravelBillingActions: true },
        },
        "@/src/features/billing/state/customer-billing-account": {
          useCustomerBillingAccount: () => ({
            paymentState: state,
            confirmSelectedInvoicePayment: (v) => calls.push(v),
          }),
        },
        "@/src/infrastructure/demo/fixtures/mock-billing": {
          mockPaymentPresentation: () => ({}),
        },
        "@/src/shared/ui/system/app-state-screen": { AppStateScreen: "Screen" },
      },
    );
    await act(async () => {
      ui = create(React.createElement(Status));
    });
    cb("background");
    cb("active");
    assert.deepEqual(calls, [true]);
    state = "confirmed";
    await act(async () => ui.update(React.createElement(Status)));
    assert.equal(cb, null);
    return;
  }
  mocks["../../infrastructure/auth/operator-wallet"] = require(
    process.cwd() + "/" + role + "/src/infrastructure/auth/operator-wallet.js",
  );
  const Wallet = component(
    role + "/src/features/home/OperatorWallet.js",
    mocks,
  );
  let pending = false;
  const wallet = async (c) => {
    calls.push(c);
    if (c?.verify) {
      assert.equal(c.verify, id);
      return { id, status: "credited" };
    }
    if (c) {
      pending = true;
      return { id, status: "pending" };
    }
    return {
      termsId: 1,
      currency: "ZMW",
      topUpMinMinor: 1,
      topUpMaxMinor: 10000,
      purchasesEnabled: !pending,
      entries: [],
      reviewPurchases: [],
      pendingPurchase: pending ? { id, amountMinor: 500 } : null,
    };
  };
  await act(async () => {
    ui = create(
      React.createElement(Wallet, { wallet, storageKey: role, refresh() {} }),
    );
  });
  const button = (text) => ui.root.findByProps({ text }).props.on();
  await act(async () => {
    const inputs = ui.root.findAllByType("Input");
    inputs[0].props.onChangeText("5");
    inputs[1].props.onChangeText("0971234567");
  });
  button("Buy float");
  assert.match(dialog[1], /debit ZMW 5.00/);
  assert.equal(calls.filter(Boolean).length, 0);
  await act(async () => dialog[2][1].onPress());
  assert.equal(stored[role + ".pending"], id);
  pending = false;
  await act(async () => cb("active"));
  assert.equal(calls.filter(Boolean).length, 1);
  assert.equal(ui.root.findAllByType("Input").length, 0);
  await act(async () => button("Check previous payment"));
  assert.deepEqual(stored, {});
  assert.equal(ui.root.findAllByType("Input").length, 2);
  assert.equal(calls.filter((c) => c?.requestId).length, 1);
  await act(async () => ui.unmount());
  assert.equal(cb, null);
}
(async () => {
  for (const r of ["customer", "agent", "driver"]) {
    await test(r);
    console.log("PASS", r);
  }
})();
