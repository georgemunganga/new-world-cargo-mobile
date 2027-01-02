import { cancellationOption } from "../src/features/booking/local-waiting-status";
import { MobileApiError } from "../src/infrastructure/api/errors";
import { beforeEach, expect, it, vi } from "vitest";
import { localExceptions as flow } from "../src/infrastructure/laravel/local-exceptions";
import { laravelShipmentRepository as shipments } from "../src/infrastructure/laravel/laravel-shipment-adapter";
import { laravelReturnRequestRepository as returns } from "../src/infrastructure/laravel/laravel-return-request-adapter";
const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../src/infrastructure/api/client", () => ({
  apiClient: { get, post },
}));
const shipment = {
  id: "8",
  trackingNumber: "NWC8",
  service: "local",
  revision: 4,
  status: "pending",
  allowedActions: ["cancel", "report_issue"],
};
const selected = { id: "5", shipmentId: "8", revision: 3 };
const cancelled = { ...selected, status: "cancelled", revision: 4 };
const report = {
  shipmentId: "8",
  issue: "damaged" as const,
  detail: "  Outer seal broken  ",
};
const attachmentFileId = "12345678-1234-4321-8234-123456789012";
beforeEach(() => {
  get.mockReset();
  post.mockReset();
});
it("sends the current revision and confirms only the matching cancelled shipment", async () => {
  get.mockResolvedValue({ data: shipment });
  post.mockResolvedValueOnce({
    data: { ...shipment, status: "cancelled", revision: 5 },
  });
  expect((await shipments.performAction("8", "cancel", 4)).status).toBe(
    "cancelled",
  );
  expect(post).toHaveBeenCalledWith(
    "/api/v1/shipments/8/actions",
    { action: "cancel" },
    { headers: { "If-Match": "4" } },
  );
  post.mockResolvedValueOnce({ data: shipment });
  await expect(shipments.performAction("8", "cancel")).rejects.toThrow();
});
it("blocks drafts, stale revisions and jobs without cancellation authority", async () => {
  await expect(
    shipments.performAction("booking-8", "cancel"),
  ).rejects.toThrow();
  expect(get).not.toHaveBeenCalled();
  for (const patch of [
    { id: "9" },
    { revision: 6 },
    { allowedActions: [] },
    { status: "in_transit" },
  ]) {
    get.mockResolvedValueOnce({ data: { ...shipment, ...patch } });
    await expect(shipments.performAction("8", "cancel", 4)).rejects.toThrow();
  }
  expect(post).not.toHaveBeenCalled();
});
it("does not retry a cancellation conflict", async () => {
  get.mockResolvedValueOnce({ data: shipment });
  post.mockRejectedValueOnce({ status: 409 });
  await expect(shipments.performAction("8", "cancel")).rejects.toMatchObject({
    status: 409,
  });
  expect(post).toHaveBeenCalledTimes(1);
});
it("links evidence to a case using the owned local tracking number once", async () => {
  get.mockResolvedValueOnce({ data: shipment });
  const subject = "Damaged parcel · NWC8";
  post.mockResolvedValueOnce({
    data: {
      id: "21",
      subject,
      category: "local-delivery",
      detail: "Outer seal broken",
      status: "open",
      attachmentFileIds: [attachmentFileId],
    },
  });
  const first = flow.report({ ...report, attachmentFileId });
  await expect(flow.report(report)).rejects.toThrow();
  expect((await first).id).toBe("21");
  expect(post).toHaveBeenCalledWith("/api/v1/support/cases", {
    category: "local-delivery",
    shipmentNumber: "NWC8",
    subject,
    detail: "Outer seal broken",
    attachmentFileId,
  });
  expect(post).toHaveBeenCalledTimes(1);
  get.mockResolvedValueOnce({ data: { id: "21", status: "in_review" } });
  expect((await flow.getCase("21")).status).toBe("waiting");
});
it("rejects denied and unrelated shipments and unsupported issue categories", async () => {
  get.mockRejectedValueOnce({ status: 403 });
  await expect(flow.report(report)).rejects.toMatchObject({ status: 403 });
  for (const patch of [
    { id: "2" },
    { service: "import" },
    { allowedActions: [] },
  ]) {
    get.mockResolvedValueOnce({ data: { ...shipment, ...patch } });
    await expect(flow.report(report)).rejects.toThrow();
  }
  await expect(
    flow.report({ ...report, issue: "refund" as never }),
  ).rejects.toThrow();
  await expect(
    flow.report({ ...report, attachmentFileId: "bad" }),
  ).rejects.toThrow();
  expect(post).not.toHaveBeenCalled();
});
it("keeps pickup cancellation separate from delivery cancellation", async () => {
  get.mockResolvedValue({ data: { ...selected, status: "requested" } });
  expect(await flow.currentPickup("7")).toBeNull();
  const pickup = await flow.currentPickup("8");
  post.mockResolvedValueOnce({ data: cancelled });
  await flow.cancelPickup(pickup!);
  expect(post).toHaveBeenCalledWith(
    "/api/v1/pickups/5/cancel",
    {},
    { headers: { "If-Match": "3" } },
  );
  post.mockResolvedValueOnce({ data: { ...cancelled, shipmentId: "9" } });
  await expect(flow.cancelPickup(selected)).rejects.toThrow();
});
it("cancels only a requested return at its original revision", async () => {
  for (const patch of [
    { status: "approved" },
    { revision: 4 },
    { shipmentId: "1" },
  ]) {
    get.mockResolvedValueOnce({
      data: { ...selected, status: "requested", ...patch },
    });
    await expect(flow.cancelReturn(selected)).rejects.toThrow();
  }
  expect(post).not.toHaveBeenCalled();
  get.mockResolvedValueOnce({ data: { ...selected, status: "requested" } });
  post.mockResolvedValueOnce({ data: cancelled });
  expect((await flow.cancelReturn(selected)).status).toBe("cancelled");
  expect(post).toHaveBeenCalledWith(
    "/api/v1/returns/5/cancel",
    {},
    { headers: { "If-Match": "3" } },
  );
});
it("accepts a previously approved return without creating a second request", async () => {
  const input = {
    shipment: { id: "8", reference: "NWC8", status: "delivered" as const },
    reason: "damaged" as const,
    handover: "collection-point" as const,
  };
  await expect(
    returns.submitReturn({
      ...input,
      shipment: { ...input.shipment, status: "cancelled" },
    }),
  ).rejects.toThrow();
  post.mockResolvedValueOnce({
    data: {
      ...selected,
      status: "approved",
      handover: "drop_off",
      reason: "damaged",
    },
  });
  expect((await returns.submitReturn(input)).status).toBe("approved");
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith("/api/v1/returns", {
    shipmentId: 8,
    reason: "damaged",
    handover: "drop_off",
  });
});
it("reads back a lost shipment cancellation once and blocks duplicate taps", async () => {
  get
    .mockResolvedValueOnce({ data: shipment })
    .mockResolvedValueOnce({ data: shipment })
    .mockResolvedValueOnce({
      data: { ...shipment, status: "cancelled", revision: 5 },
    });
  post.mockRejectedValueOnce(new MobileApiError("TIMEOUT", "timeout"));
  const results = await Promise.allSettled([
    shipments.performAction("8", "cancel", 4),
    shipments.performAction("8", "cancel", 4),
  ]);
  expect(results[0]).toMatchObject({
    status: "fulfilled",
    value: { status: "cancelled" },
  });
  expect(results[1].status).toBe("rejected");
  expect(post).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledTimes(3);
});
it("never accepts a replacement shipment or later revision on readback", async () => {
  for (const patch of [{ id: "9" }, { revision: 6 }, { status: "pending" }]) {
    get.mockResolvedValueOnce({ data: shipment }).mockResolvedValueOnce({
      data: { ...shipment, status: "cancelled", revision: 5, ...patch },
    });
    post.mockRejectedValueOnce(
      new MobileApiError("SERVER_ERROR", "lost", { status: 502 }),
    );
    await expect(shipments.performAction("8", "cancel", 4)).rejects.toThrow(
      /unconfirmed/,
    );
  }
  expect(post).toHaveBeenCalledTimes(3);
});
it("recovers a lost return cancellation using the same return ID", async () => {
  get
    .mockResolvedValueOnce({ data: { ...selected, status: "requested" } })
    .mockResolvedValueOnce({ data: cancelled });
  post.mockRejectedValueOnce(
    new MobileApiError("NETWORK_UNAVAILABLE", "offline"),
  );
  expect((await flow.cancelReturn(selected)).status).toBe("cancelled");
  expect(get.mock.calls.map((c) => c[0])).toEqual([
    "/api/v1/returns/5",
    "/api/v1/returns/5",
  ]);
  expect(post).toHaveBeenCalledTimes(1);
});
it("does not treat a vanished pickup as a cancellation", async () => {
  get.mockResolvedValueOnce({ data: { ...selected, status: "scheduled" } });
  post.mockRejectedValueOnce(new MobileApiError("TIMEOUT", "offline"));
  await expect(flow.cancelPickup(selected)).rejects.toThrow(/unconfirmed/);
  expect(get).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledTimes(1);
});
const activeCase = {
  id: "21",
  subject: "Damaged parcel · NWC8",
  detail: "Outer seal broken",
  status: "in_review",
  category: "local-delivery",
  attachmentFileIds: [attachmentFileId],
};
it("recovers exactly one active case after a lost write without posting twice", async () => {
  get.mockResolvedValueOnce({ data: shipment }).mockResolvedValueOnce({
    data: [activeCase, { ...activeCase, status: "resolved" }],
  });
  post.mockRejectedValueOnce(new MobileApiError("TIMEOUT", "timeout"));
  expect(await flow.report({ ...report, attachmentFileId })).toMatchObject({
    id: "21",
    status: "waiting",
  });
  expect(post).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenLastCalledWith("/api/v1/support/cases");
});
it("does not attribute different evidence or ambiguous cases to a lost submission", async () => {
  for (const rows of [
    [activeCase, activeCase],
    [{ ...activeCase, attachmentFileIds: [] }],
    [{ ...activeCase, detail: "Other" }],
    [{ ...activeCase, category: "unrelated" }],
  ]) {
    get
      .mockResolvedValueOnce({ data: shipment })
      .mockResolvedValueOnce({ data: rows });
    post.mockRejectedValueOnce(
      new MobileApiError("SERVER_ERROR", "server", { status: 503 }),
    );
    await expect(flow.report({ ...report, attachmentFileId })).rejects.toThrow(
      /Check support/,
    );
  }
});
it("does not recover a denied report by listing cases", async () => {
  get.mockResolvedValueOnce({ data: shipment });
  post.mockRejectedValueOnce(
    new MobileApiError("FORBIDDEN", "denied", { status: 403 }),
  );
  await expect(flow.report(report)).rejects.toThrow("denied");
  expect(get).toHaveBeenCalledTimes(1);
});

it("never reports a different active return as the submitted return", async () => {
  const input = {
    shipment: { id: "8", reference: "NWC8", status: "delivered" as const },
    reason: "damaged" as const,
    handover: "collection-point" as const,
  };
  const data = {
    ...selected,
    status: "requested",
    handover: "drop_off",
    reason: "damaged",
  };
  for (const patch of [
    { reason: "other" },
    { handover: "pickup" },
    { handover: "unknown" },
    { id: "invalid" },
    { id: "0" },
    { id: "9007199254740992" },
    { shipmentId: "9" },
    { status: "cancelled" },
  ]) {
    post.mockResolvedValueOnce({ data: { ...data, ...patch } });
    await expect(returns.submitReturn(input)).rejects.toThrow(
      /Refresh your returns/,
    );
  }
  post.mockResolvedValueOnce({ data });
  expect(await returns.submitReturn(input)).toMatchObject({
    id: "5",
    reason: "damaged",
    handover: "collection-point",
  });
});

it("only cancels an owned pending booking with server permission and a known revision", async () => {
  const booking = {
    ...shipment,
    id: "booking-8",
    revision: 1,
    deliveryDetails: { sender: { phone: " 123 " }, quoteMinor: 2500 },
  };
  for (const patch of [
    { allowedActions: [] },
    { shipmentId: "44" },
    { status: "cancelled" },
    { service: "import" },
  ]) {
    get.mockResolvedValueOnce({ data: { ...booking, ...patch } });
    await expect(
      shipments.performAction("booking-8", "cancel", 1),
    ).rejects.toThrow();
  }
  expect(post).not.toHaveBeenCalled();
  get.mockResolvedValue({ data: booking });
  expect(
    (await shipments.getShipment("booking-8"))?.deliveryDetails?.sender?.phone,
  ).toBe("123");
  post.mockResolvedValueOnce({
    data: { ...booking, status: "cancelled", revision: 2 },
  });
  expect((await shipments.performAction("booking-8", "cancel", 1)).status).toBe(
    "cancelled",
  );
  expect(post).toHaveBeenCalledWith(
    "/api/v1/bookings/8/cancel",
    { action: "cancel" },
    { headers: { "If-Match": "1" } },
  );
});

it("only displays no cancellation fee when confirmed by the server", async () => {
  const data = { ...shipment, status: "cancelled" };
  get.mockResolvedValueOnce({ data });
  expect(
    (await shipments.getShipment("8"))?.cancellationFeeMinor,
  ).toBeUndefined();
  get.mockResolvedValueOnce({ data: { ...data, cancellationFeeMinor: 0 } });
  expect((await shipments.getShipment("8"))?.cancellationFeeMinor).toBe(0);
});

it("refreshes a pending booking after online cancellation becomes available without posting on review", async () => {
  const pending = {
    ...shipment,
    id: "booking-8",
    revision: 1,
    shipmentId: null,
  };
  get
    .mockResolvedValueOnce({
      data: { ...pending, allowedActions: ["report_issue"] },
    })
    .mockResolvedValueOnce({ data: pending });
  expect(
    cancellationOption(await shipments.getShipment("booking-8"), false, 0),
  ).toBe("support");
  expect(
    cancellationOption(await shipments.getShipment("booking-8"), false, 0),
  ).toBe("cancel");
  expect(post).not.toHaveBeenCalled();
});
