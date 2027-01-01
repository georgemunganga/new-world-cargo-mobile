type MessagePage = {
  items: { lastMessageId: number; unreadCount?: number }[];
  nextBefore: number | null;
};

// An assignment can exist before either party has sent a message.
export async function hasDeliveryMessages(
  page: MessagePage,
  list: (before: number) => Promise<MessagePage>,
  active: () => boolean,
) {
  while (active()) {
    if (
      page.items.some(
        (row) => row.lastMessageId > 0 || (row.unreadCount ?? 0) > 0,
      )
    )
      return true;
    if (page.nextBefore == null) return false;
    page = await list(page.nextBefore);
  }
  return false;
}
