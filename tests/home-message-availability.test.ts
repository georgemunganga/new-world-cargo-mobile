import { it, expect, vi } from "vitest";
import { hasDeliveryMessages } from "../src/features/home/message-availability";
const active = () => true;
it("does not surface empty delivery conversations", async () => {
  const list = vi.fn();
  expect(
    await hasDeliveryMessages({ items: [], nextBefore: null }, list, active),
  ).toBe(false);
  expect(
    await hasDeliveryMessages(
      { items: [{ lastMessageId: 0 }], nextBefore: null },
      list,
      active,
    ),
  ).toBe(false);
  expect(list).not.toHaveBeenCalled();
});
it("keeps read messages visible even when newer assignments are empty", async () => {
  const list = vi
    .fn()
    .mockResolvedValue({
      items: [{ lastMessageId: 1, unreadCount: 0 }],
      nextBefore: null,
    });
  expect(
    await hasDeliveryMessages(
      { items: [{ lastMessageId: 0 }], nextBefore: 4 },
      list,
      active,
    ),
  ).toBe(true);
  expect(list).toHaveBeenCalledWith(4);
});
it("does not continue an inbox check after leaving Home", async () => {
  const list = vi.fn();
  expect(
    await hasDeliveryMessages({ items: [], nextBefore: 5 }, list, () => false),
  ).toBe(false);
  expect(list).not.toHaveBeenCalled();
});
