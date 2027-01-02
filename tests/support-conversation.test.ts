import { expect, it, vi } from "vitest";
import {
  readSupportConversation,
  replyToSupport,
} from "../src/infrastructure/laravel/laravel-support-adapter";
const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../src/infrastructure/api/client", () => ({
  apiClient: { get, post },
}));
it("hides reply on older servers and resolved cases", async () => {
  get
    .mockResolvedValueOnce({ data: { id: "1" } })
    .mockResolvedValueOnce({
      data: { id: "1", messages: [], status: "resolved", canReply: true },
    });
  expect((await readSupportConversation("1")).canReply).toBe(false);
  expect((await readSupportConversation("1")).canReply).toBe(false);
});
it("checks the case and the reply following the last seen message", async () => {
  const data = {
    id: "2",
    canReply: true,
    messages: [
      { id: "1", sender: "support", time: "today", body: "Hello" },
      { id: "5", sender: "customer", time: "now", body: "Thanks" },
    ],
  };
  post.mockResolvedValue({ data });
  expect((await replyToSupport("2", " Thanks ", "1")).messages).toHaveLength(2);
  expect(post).toHaveBeenCalledWith("/api/v1/support/cases/2/messages", {
    body: "Thanks",
    lastMessageId: "1",
  });
  await expect(replyToSupport("2", "Other", "1")).rejects.toThrow();
  await expect(replyToSupport("8", "Thanks", "1")).rejects.toThrow();
  await expect(replyToSupport("2", "Thanks", "3")).rejects.toThrow();
});
