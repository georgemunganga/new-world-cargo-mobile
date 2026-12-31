import { beforeEach, it, expect, vi } from "vitest";
import { deliveryEvidence } from "../src/infrastructure/laravel/delivery-evidence";
import { exportProofOfDelivery } from "../src/infrastructure/device/customer-document-export";
import type { Shipment } from "../src/domain/cargo";
const { get, saveTextFile } = vi.hoisted(() => ({
  get: vi.fn(),
  saveTextFile: vi.fn(),
}));
vi.mock("../src/infrastructure/api/client", () => ({ apiClient: { get } }));
vi.mock("../src/infrastructure/config/feature-flags", () => ({
  featureFlags: { useLaravelShipments: true },
}));
vi.mock("../src/infrastructure/device/file-service", () => ({
  fileService: { saveTextFile },
}));
const shipment = { id: "22", reference: "NWC/22" } as Shipment;
const proof = {
  shipmentId: "22",
  occurredAt: "2026-12-31T12:00:00Z",
  method: "customer_confirmation",
  receipt: "abcdaaaa-1234-4000-8abc-123456789abc",
};
const doc = {
  filename: "new-worldcargo-proof-nwc-22.html",
  mimeType: "text/html;charset=utf-8",
  content: "<p>Receipt " + proof.receipt + "</p>",
};
beforeEach(() => {
  vi.resetAllMocks();
  saveTextFile.mockResolvedValue({ ok: true, value: doc });
});
it("verifies the owner receipt and removes contact details", async () => {
  get.mockResolvedValue({ data: { ...proof, recipientName: "private" } });
  expect(await deliveryEvidence("22", proof.receipt)).toEqual({
    kind: "owner",
    occurredAt: proof.occurredAt,
    receipt: proof.receipt,
  });
  await expect(deliveryEvidence("22", "wrong")).rejects.toThrow();
});
it("pending and denied requests cannot generate a proof document", async () => {
  get.mockResolvedValueOnce({ data: null }).mockRejectedValueOnce(Error("403"));
  for (let n = 0; n < 2; n++)
    expect((await exportProofOfDelivery(shipment)).status).toBe("unavailable");
  expect(get).toHaveBeenCalledTimes(2);
  expect(saveTextFile).not.toHaveBeenCalled();
});
it("fails closed on another shipment, malformed confirmation or invalid reference", async () => {
  await expect(deliveryEvidence("../")).rejects.toThrow();
  expect(get).not.toHaveBeenCalled();
  for (const patch of [
    { shipmentId: "23" },
    { method: "recorded" },
    { receipt: null },
    { occurredAt: "invalid" },
    { receipt: "text" },
  ]) {
    get.mockResolvedValueOnce({ data: { ...proof, ...patch } });
    await expect(deliveryEvidence("22")).rejects.toThrow();
  }
});
it("saves only the matching server proof", async () => {
  get
    .mockResolvedValueOnce({ data: proof })
    .mockResolvedValueOnce({ data: doc });
  expect((await exportProofOfDelivery(shipment)).status).toBe("downloaded");
  expect(get.mock.calls.map(([url]) => url)).toEqual([
    "/api/v1/shipments/22/proof-of-delivery",
    "/api/v1/shipments/22/proof-of-delivery-document",
  ]);
  expect(saveTextFile).toHaveBeenCalledTimes(1);
});
it("rejects unrelated documents and a failed device save", async () => {
  for (const patch of [
    { content: "<p>Receipt unrelated</p>" },
    { filename: "../wrong.html" },
    { mimeType: "application/json" },
    {},
  ]) {
    get
      .mockResolvedValueOnce({ data: proof })
      .mockResolvedValueOnce({ data: { ...doc, ...patch } });
    saveTextFile.mockRejectedValue(Error("disk"));
    expect((await exportProofOfDelivery(shipment)).status).toBe("unavailable");
  }
  expect(saveTextFile).toHaveBeenCalledTimes(1);
});
it("preserves legacy exports without upgrading them to an owner confirmation", async () => {
  const legacy = { ...proof, method: null, occurredAt: null, receipt: null };
  get
    .mockResolvedValueOnce({ data: legacy })
    .mockResolvedValueOnce({ data: legacy })
    .mockResolvedValueOnce({ data: { ...doc, content: "<p>Delivered</p>" } });
  expect((await deliveryEvidence("22")).kind).toBe("legacy");
  expect((await exportProofOfDelivery(shipment)).status).toBe("downloaded");
});
