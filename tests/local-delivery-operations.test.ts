import { beforeEach, expect, it, vi } from "vitest";
import { validLocalRoute } from "../src/domain/navigation/local-city";
import { isValidPhoneInput } from "../src/domain/auth/auth-flow";
import { submitLocal } from "../src/infrastructure/laravel/local-submission";
import { laravelShipmentRepository } from "../src/infrastructure/laravel/laravel-shipment-adapter";
import {
  confirmReceipt,
  pendingReceipts,
} from "../src/infrastructure/laravel/customer-dashboard";
const { post, get, store } = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
  store: new Map<string, string>(),
}));
vi.mock("../src/infrastructure/api/client", () => ({
  apiClient: { get, post },
}));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (k: string) => store.get(k),
    setItem: async (k: string, v: string) => store.set(k, v),
    removeItem: async (k: string) => store.delete(k),
  },
}));
beforeEach(() => {
  store.clear();
  post.mockReset();
  get.mockReset();
});
const pickup = { city: "Lusaka", latitude: -15.4, longitude: 28.3 };
const destination = { ...pickup, latitude: -15.37 };
it("quotes only distinct same-city points without requiring device coordinates", () => {
  expect(validLocalRoute(pickup, destination)).toBe(true);
  expect(validLocalRoute(pickup, pickup)).toBe(false);
  expect(validLocalRoute(pickup, { ...destination, city: "Kitwe" })).toBe(
    false,
  );
  expect(validLocalRoute(pickup, undefined)).toBe(false);
  expect(isValidPhoneInput("0000000000")).toBe(false);
  expect(isValidPhoneInput("+260971234567")).toBe(true);
});
it("reuses the open draft after a lost submit response", async () => {
  post
    .mockResolvedValueOnce({ data: { id: "17" } })
    .mockRejectedValueOnce(Error("offline"));
  await expect(submitLocal({ pickup }, "a")).rejects.toThrow();
  expect([...store.values()]).toEqual(["17"]);
  get.mockResolvedValueOnce({
    data: { id: "17", status: "draft", payload: { pickup } },
  });
  post.mockResolvedValueOnce({ data: { id: "booking-8" } });
  await submitLocal({ pickup }, "a");
  expect(post.mock.calls.map((c) => c[0])).toEqual([
    "/api/v1/shipment-drafts",
    "/api/v1/shipment-drafts/17/submit",
    "/api/v1/shipment-drafts/17/submit",
  ]);
  expect(store.size).toBe(0);
});
it("does not automatically repeat a completed booking", async () => {
  store.set("nwc.local.pending.a", "17");
  get.mockResolvedValueOnce({ data: { id: "17", status: "submitted" } });
  await expect(submitLocal({ pickup }, "a")).rejects.toThrow(/already/);
  expect(post).not.toHaveBeenCalled();
});
it("loads the staff conversion using the linked shipment ID", async () => {
  get
    .mockResolvedValueOnce({ data: { id: "booking-17", shipmentId: "43" } })
    .mockResolvedValueOnce({ data: { id: "43", code: "ABC" } });
  expect(
    (await laravelShipmentRepository.getShipment("booking-17"))?.code,
  ).toBe("ABC");
  expect(get.mock.calls.map((c) => c[0])).toEqual([
    "/api/v1/bookings/17",
    "/api/v1/shipments/43",
  ]);
});
it("uses the owner assignment revision and verifies the delivered receipt", async () => {
  const proof = { id: 9, revision: 7, shipmentId: 21, code: "L-7" };
  expect(pendingReceipts({ awaitingConfirmation: [null, {}, proof] })).toEqual([
    proof,
  ]);
  post.mockResolvedValueOnce({
    data: {
      assignmentId: 9,
      actor: "customer",
      revision: 8,
      state: "delivered",
      action: "confirm",
      receipt: "done",
    },
  });
  await confirmReceipt(proof);
  expect(post).toHaveBeenCalledWith(
    "/api/v1/mobile/customer/assignments/9/confirm",
    { received: true, revision: 7 },
  );
  post.mockResolvedValueOnce({
    data: {
      assignmentId: 21,
      state: "delivered",
      action: "confirm",
      receipt: "wrong",
    },
  });
  await expect(confirmReceipt(proof)).rejects.toThrow();
});

it("replays a lost confirmation with exactly the same assignment and revision", async () => {
  const proof = { id: 9, revision: 7, shipmentId: 21, code: "L-7" };
  const receipt = {
    assignmentId: 9,
    actor: "customer",
    revision: 8,
    state: "delivered",
    action: "confirm",
    receipt: "confirmed-9",
  };
  post
    .mockRejectedValueOnce(Error("timeout"))
    .mockResolvedValueOnce({ data: receipt });
  await expect(confirmReceipt(proof)).rejects.toThrow();
  await expect(confirmReceipt(proof)).resolves.toEqual(receipt);
  expect(post.mock.calls[0]).toEqual(post.mock.calls[1]);
  expect(post.mock.calls[1]).toEqual([
    "/api/v1/mobile/customer/assignments/9/confirm",
    { received: true, revision: 7 },
  ]);
});
it("requires owner confirmation on the exact next revision and prevents overlapping submissions", async () => {
  const proof = { id: 9, revision: 7, shipmentId: 21, code: "L-7" };
  const event = {
    assignmentId: 9,
    actor: "customer",
    revision: 8,
    state: "delivered",
    action: "confirm",
    receipt: "R9",
  };
  await expect(confirmReceipt({ ...proof, revision: 0 })).rejects.toThrow();
  expect(post).not.toHaveBeenCalled();
  for (const patch of [
    { actor: "driver" },
    { revision: 7 },
    { receipt: "  " },
  ]) {
    post.mockResolvedValueOnce({ data: { ...event, ...patch } });
    await expect(confirmReceipt(proof)).rejects.toThrow();
  }
  post.mockResolvedValueOnce({ data: event });
  const first = confirmReceipt(proof);
  await expect(confirmReceipt(proof)).rejects.toThrow(/progress/);
  await expect(first).resolves.toEqual(event);
  expect(post).toHaveBeenCalledTimes(4);
});
