import { beforeEach, expect, it, vi } from "vitest";
import {
  customerDeliveryRecovery,
  interruptedReceipts,
} from "../src/infrastructure/laravel/customer-delivery-recovery";
const { store, get, post, token, save } = vi.hoisted(() => ({
  store: new Map<string, string>(),
  get: vi.fn(),
  post: vi.fn(),
  token: vi.fn(),
  save: vi.fn(),
}));
vi.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => store.get(key) ?? null,
  setItemAsync: save,
  deleteItemAsync: async (key: string) => {
    store.delete(key);
  },
}));
vi.mock("../src/infrastructure/api/client", () => ({
  apiClient: {},
  createApiClient: () => ({ get, post }),
}));
vi.mock("../src/infrastructure/config/env", () => ({
  mobileEnv: { apiBaseUrl: "https://staging.newworldcargo.com/api/v1" },
}));
vi.mock("../src/infrastructure/core/auth", () => ({ getSessionToken: token }));
const proof = { id: 16, revision: 7, code: "PK-SECRET", shipmentId: 21 };
const receipt = "eeae76c6-ecb7-434d-aac2-6c81c4c768b5";
const open = () => customerDeliveryRecovery(() => false);
let rows: unknown[], evidence: unknown, account: string;
beforeEach(() => {
  vi.resetAllMocks();
  store.clear();
  rows = [proof];
  evidence = null;
  account = "2";
  token.mockResolvedValue("private-token");
  save.mockImplementation(async (k: string, v: string) => {
    store.set(k, v);
  });
  get.mockImplementation(async (path: string) => {
    if (path.includes("/confirmation?revision="))
      throw Object.assign(Error("missing"), { options: { status: 404 } });
    if (path === "/api/v1/profile") return { data: { id: account } };
    if (path === "/api/v1/mobile/customer/dashboard")
      return { data: { awaitingConfirmation: rows } };
    if (path === "/api/v1/shipments/21/proof-of-delivery")
      return { data: evidence };
    throw Error("Unexpected path");
  });
  post.mockRejectedValue(Error("lost response"));
});
it("records before confirming and reads shipment evidence without claiming an assignment receipt", async () => {
  const a = await open();
  await expect(a.submit(proof, true)).rejects.toThrow("lost");
  expect(JSON.stringify([...store])).not.toMatch(/PK-SECRET|private-token/);
  expect(save.mock.invocationCallOrder[0]).toBeLessThan(
    post.mock.invocationCallOrder[0],
  );
  rows = [];
  evidence = {
    shipmentId: "21",
    receipt,
    occurredAt: "2026-12-31T12:00:00Z",
    method: "customer_confirmation",
  };
  const b = await open();
  const [marker] = await b.pending();
  await expect(b.finish(marker, true)).rejects.toThrow();
  await expect(b.submit(proof, true)).rejects.toThrow(/interrupted/);
  const { record, result } = await b.check(marker.id);
  expect(result).toMatchObject({
    status: "shipment_evidence",
    evidence: { receipt },
  });
  await b.finish(record, true);
  expect(await b.pending()).toEqual([]);
  expect(post).toHaveBeenCalledTimes(1);
});
it("distinguishes pending, replacement, legacy and missing evidence", async () => {
  const a = await open();
  await expect(a.submit(proof, true)).rejects.toThrow();
  const b = await open();
  expect((await b.check(16)).result.status).toBe("awaiting_confirmation");
  rows = [{ ...proof, id: 88 }];
  expect((await b.check(16)).result.status).toBe("changed");
  rows = [];
  expect((await b.check(16)).result.status).toBe("review_required");
  evidence = {
    shipmentId: "21",
    receipt: null,
    method: "recorded",
    occurredAt: null,
  };
  expect((await b.check(16)).result.status).toBe("review_required");
  expect(post).toHaveBeenCalledTimes(1);
});
it("declines changed or missing assignments and requires an explicit decision", async () => {
  const a = await open();
  await expect(a.submit(proof, false)).rejects.toThrow();
  for (const bad of [
    [],
    [proof, proof],
    [{ ...proof, code: "other" }],
    [{ ...proof, revision: 8 }],
    [{ ...proof, shipmentId: 25 }],
    [null],
  ]) {
    rows = bad;
    await expect(a.submit(proof, true)).rejects.toThrow();
  }
  expect(store.size).toBe(0);
  expect(post).not.toHaveBeenCalled();
});
it("keeps accounts separate and rejects stale sessions", async () => {
  const a = await open();
  await expect(a.submit(proof, true)).rejects.toThrow();
  account = "3";
  token.mockResolvedValue("other");
  await expect(a.pending()).rejects.toThrow();
  expect(await (await open()).pending()).toEqual([]);
});
it("does not send if secure storage fails", async () => {
  save.mockRejectedValueOnce(Error("locked"));
  await expect((await open()).submit(proof, true)).rejects.toThrow("locked");
  expect(post).not.toHaveBeenCalled();
});
it("clears the marker only after verifying the returned event", async () => {
  const a = await open();
  post.mockResolvedValueOnce({
    data: {
      receipt,
      actor: "customer",
      action: "confirm",
      state: "delivered",
      revision: 8,
      assignmentId: 16,
    },
  });
  expect(await a.submit(proof, true)).toMatchObject({ receipt });
  expect(await a.pending()).toEqual([]);
  expect(post).toHaveBeenCalledWith(
    "/api/v1/mobile/customer/assignments/16/confirm",
    { received: true, revision: 7 },
  );
});
it("checks ten interrupted deliveries against one dashboard and never retries a confirmation", async () => {
  const a = await open();
  const items = Array.from({ length: 10 }, (_, i) => ({
    ...proof,
    id: 16 + i,
    shipmentId: 21 + i,
  }));
  rows = items;
  for (const item of items)
    await expect(a.submit(item, true)).rejects.toThrow("lost response");
  const b = await open();
  get.mockClear();
  post.mockClear();
  rows = items.slice(1);
  evidence = {
    shipmentId: "21",
    receipt,
    occurredAt: "2026-12-31T12:00:00Z",
    method: "customer_confirmation",
  };
  const results = await b.checkAll();
  expect(results).toHaveLength(10);
  expect(results[0].result.status).toBe("shipment_evidence");
  expect(
    results.slice(1).every((r) => r.result.status === "awaiting_confirmation"),
  ).toBe(true);
  expect(
    get.mock.calls.filter(([url]) => url.includes("/confirmation?")).length,
  ).toBe(10);
  expect(
    get.mock.calls
      .map((c) => c[0])
      .filter((path) => !path.includes("/confirmation?")),
  ).toEqual([
    "/api/v1/mobile/customer/dashboard",
    "/api/v1/shipments/21/proof-of-delivery",
  ]);
  expect(post).not.toHaveBeenCalled();
  await b.finish(results[0].record, true);
  expect(await b.pending()).toHaveLength(9);
});
it("skips the dashboard when there is nothing to review", async () => {
  const a = await open();
  get.mockClear();
  expect(await a.checkAll()).toEqual([]);
  expect(get).not.toHaveBeenCalled();
});
it("rejects ambiguous shipment references and retains every pending entry", async () => {
  const a = await open();
  await expect(a.submit(proof, true)).rejects.toThrow("lost response");
  rows = [proof, { ...proof, id: 49 }];
  await expect(a.checkAll()).rejects.toThrow(/Refresh/);
  expect(await a.pending()).toHaveLength(1);
});
it("rejects a late account switch during a batch", async () => {
  const a = await open();
  await expect(a.submit(proof, true)).rejects.toThrow("lost response");
  get
    .mockRejectedValueOnce(
      Object.assign(Error("missing"), { options: { status: 404 } }),
    )
    .mockResolvedValueOnce({ data: { awaitingConfirmation: [] } })
    .mockImplementationOnce(async () => {
      token.mockResolvedValue("different");
      return { data: null };
    });
  await expect(a.checkAll()).rejects.toThrow(/session/);
  expect(store.size).toBe(1);
});
const exact = {
  id: 91,
  shipmentId: 21,
  assignmentId: 16,
  revision: 8,
  receipt,
  actor: "customer",
  action: "confirm",
  state: "delivered",
  occurredAt: "2026-12-31T08:00:00Z",
};
it("reads the exact receipt by pre-confirmation revision on restart without a second write", async () => {
  const a = await open();
  await expect(a.submit(proof, true)).rejects.toThrow("lost");
  const b = await open();
  get.mockClear();
  get
    .mockResolvedValueOnce({ data: { ...exact, privateNote: "hidden" } })
    .mockResolvedValueOnce({ data: exact });
  const { record, result } = await b.check(16);
  expect(result).toMatchObject({
    status: "confirmed",
    receipt,
    revision: 8,
    shipmentId: 21,
    assignmentId: 16,
  });
  expect(result).not.toHaveProperty("privateNote");
  const [latest] = await b.checkAll();
  expect(latest.result).toEqual(result);
  await expect(b.finish(record, true)).rejects.toThrow(/Review/);
  expect(get.mock.calls.map(([url]) => url)).toEqual(
    Array(2).fill(
      "/api/v1/mobile/customer/assignments/16/confirmation?revision=7",
    ),
  );
  expect(post).toHaveBeenCalledTimes(1);
  await b.finish(latest.record, true);
  expect(await b.pending()).toEqual([]);
});
it("rejects wrong owner event, action, revision, identity or malformed evidence without downgrading to shipment proof", async () => {
  const a = await open();
  await expect(a.submit(proof, true)).rejects.toThrow();
  for (const patch of [
    { id: 0 },
    { assignmentId: 22 },
    { shipmentId: "21" },
    { revision: 9 },
    { actor: "agent" },
    { action: "present" },
    { state: "returned" },
    { occurredAt: "invalid" },
    { receipt: "invalid" },
  ]) {
    get.mockClear();
    get.mockResolvedValueOnce({ data: { ...exact, ...patch } });
    await expect(a.check(16)).rejects.toThrow(/verified/);
    expect(get).toHaveBeenCalledTimes(1);
  }
  expect(await a.pending()).toHaveLength(1);
});
it("only 404 falls back and an inaccessible shipment stays unresolved", async () => {
  const a = await open();
  await expect(a.submit(proof, true)).rejects.toThrow();
  const failure = (status: number) =>
    Object.assign(Error("denied"), { options: { status } });
  for (const status of [401, 403, 422, 429, 503]) {
    get.mockClear();
    get.mockRejectedValueOnce(failure(status));
    await expect(a.checkAll()).rejects.toThrow("denied");
    expect(get).toHaveBeenCalledTimes(1);
  }
  get
    .mockRejectedValueOnce(failure(404))
    .mockResolvedValueOnce({ data: { awaitingConfirmation: [] } })
    .mockRejectedValueOnce(failure(404));
  expect((await a.check(16)).result.status).toBe("review_required");
  expect(post).toHaveBeenCalledTimes(1);
});

it("invalidates a previously checked record after a failed refresh", async () => {
  const a = await open();
  await expect(a.submit(proof, true)).rejects.toThrow();
  const previous = await a.check(16);
  get.mockRejectedValueOnce(Error("offline"));
  await expect(a.checkAll()).rejects.toThrow("offline");
  await expect(a.finish(previous.record, true)).rejects.toThrow(/Review/);
  expect(await a.pending()).toHaveLength(1);
  expect(post).toHaveBeenCalledTimes(1);
});
it("does not mark anything cleared if a later exact receipt is malformed", async () => {
  const a = await open();
  rows = [proof, { ...proof, id: 17, shipmentId: 22 }];
  for (const row of rows)
    await expect(a.submit(row as typeof proof, true)).rejects.toThrow("lost");
  get.mockResolvedValueOnce({ data: exact }).mockResolvedValueOnce({
    data: { ...exact, assignmentId: 17, shipmentId: 22, revision: 9 },
  });
  await expect(a.checkAll()).rejects.toThrow(/verified/);
  expect(await a.pending()).toHaveLength(2);
  expect(post).toHaveBeenCalledTimes(2);
});

it("shows local reminders only for the active account and checks the server profile before writes", async () => {
  await expect((await open()).submit(proof, true)).rejects.toThrow();
  expect(await interruptedReceipts("2", () => false)).toMatchObject([
    { id: 16 },
  ]);
  expect(await interruptedReceipts("3", () => false)).toEqual([]);
  await expect(customerDeliveryRecovery(() => false, "3")).rejects.toThrow(
    /account/,
  );
  expect(post).toHaveBeenCalledTimes(1);
});
