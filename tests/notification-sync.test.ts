import { beforeEach, expect, it, vi } from "vitest";
import { MobileApiError } from "../src/infrastructure/api/errors";
import { laravelNotificationsRepository as inbox } from "../src/infrastructure/laravel/laravel-notifications-adapter";
const apiClient = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../src/infrastructure/api/client", () => ({ apiClient }));
const row = {
  id: "n-1",
  customerId: "2",
  type: "exception",
  shipmentId: "76",
  unread: true,
  revision: 2,
};
beforeEach(() => {
  vi.resetAllMocks();
});
it("deduplicates a snapshot by revision then confirmed read and drops missing rows on reconnect", async () => {
  apiClient.get
    .mockResolvedValueOnce({
      data: [row, { ...row, unread: false }, row, { ...row, revision: 1 }],
    })
    .mockResolvedValueOnce({ data: [] });
  expect(await inbox.listNotifications()).toEqual([
    expect.objectContaining({
      tone: "error",
      route: "/shipments/76",
      unread: false,
    }),
  ]);
  expect(await inbox.listNotifications()).toEqual([]);
});
it("does not navigate to untrusted paths or acknowledge fabricated ids", async () => {
  apiClient.get.mockResolvedValue({
    data: [{ ...row, shipmentId: "../profile" }],
  });
  expect((await inbox.listNotifications())[0].route).toBeUndefined();
  await expect(inbox.markRead("../")).rejects.toThrow();
  expect(apiClient.patch).not.toHaveBeenCalled();
});
it("rejects mixed owners and incomplete snapshots", async () => {
  for (const data of [
    [row, { ...row, customerId: 3 }],
    [{}],
    [{ ...row, unread: "false" }],
  ]) {
    apiClient.get.mockResolvedValueOnce({ data });
    await expect(inbox.listNotifications()).rejects.toThrow();
  }
});
it("recovers a lost response only with a matching read receipt", async () => {
  const timeout = new MobileApiError("TIMEOUT", "timeout");
  apiClient.patch.mockRejectedValue(timeout);
  apiClient.get
    .mockResolvedValueOnce({ data: [{ ...row, unread: false }] })
    .mockResolvedValueOnce({ data: [row] });
  expect(await inbox.markRead(row.id)).toMatchObject({ unread: false });
  await expect(inbox.markRead(row.id)).rejects.toBe(timeout);
  expect(apiClient.patch).toHaveBeenCalledTimes(2);
});
it("fails closed on denial or wrong receipt and does not replay read-all", async () => {
  const denied = new MobileApiError("FORBIDDEN", "denied");
  apiClient.patch
    .mockRejectedValueOnce(denied)
    .mockResolvedValueOnce({ data: { ...row, id: "other", unread: false } });
  await expect(inbox.markRead(row.id)).rejects.toBe(denied);
  await expect(inbox.markRead(row.id)).rejects.toThrow();
  expect(apiClient.get).not.toHaveBeenCalled();
  apiClient.post.mockRejectedValue(new MobileApiError("TIMEOUT", "timeout"));
  await expect(inbox.markAllRead()).rejects.toThrow();
  expect(apiClient.post).toHaveBeenCalledTimes(1);
});
