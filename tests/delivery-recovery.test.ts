import { beforeEach, expect, it, vi } from "vitest";
import { customerDeliveryRecovery } from "../src/infrastructure/laravel/customer-delivery-recovery";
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
