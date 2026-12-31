import { test, vi } from "vitest";
import assert from "node:assert/strict";
import { deliveryConversations } from "../src/infrastructure/laravel/delivery-conversations";
const role = "customer";
const receipt = (n: number) =>
  "ad33e790-98fe-46a6-bd2a-" + String(n).padStart(12, "0");
const at = "2026-12-31T08:00:00Z";
const summary = {
  assignmentId: 5,
  shipmentId: 9,
  state: "in_transit",
  canSend: true,
};
const msg = (id: number, extra = {}) => ({
  id,
  receipt: receipt(id),
  actor: role,
  action: "message",
  body: "At reception",
  unavailable: false,
  occurredAt: at,
  ...extra,
});
const page = (patch = {}) => ({
  ...summary,
  messages: [],
  nextAfter: 0,
  hasMore: false,
  support: null,
  ...patch,
});
const review = {
  id: 8,
  status: "claimed",
  reviewBy: at,
  overdue: true,
  closureReceipt: null,
};
function fixture(...answers: unknown[]) {
  let seq = 100;
  const calls: { path: string; body?: unknown }[] = [];
  const api = deliveryConversations(
    role,
    async (path, body) => {
      calls.push({ path, body });
      const result = answers.shift();
      if (result instanceof Error) throw result;
      return result;
    },
    () => receipt(seq++),
    () => false,
  );
  return { api, thread: api.thread(5), calls };
}
test("uses descending assignment cursors and drops unrelated fields", async () => {
  const item = { ...summary, lastMessageId: 0, address: "private" };
  const { api, calls } = fixture(
    { items: [item], hasMore: true },
    { items: [], hasMore: false },
    { items: [item, item], hasMore: false },
  );
  const list = await api.list();
  assert.equal(list.nextBefore, 5);
  assert.equal("address" in list.items[0], false);
  await api.list(5);
  assert.equal(calls[1].path, "/mobile/" + role + "/conversations?before=5");
  await assert.rejects(api.list());
  assert.throws(() => api.thread(-1));
});
test("reads 50 at a time and preserves unavailable messages and dispatch claims", async () => {
  const first = Array.from({ length: 50 }, (_, i) => msg(i + 1));
  const { thread, calls } = fixture(
    page({ messages: first, nextAfter: 50, hasMore: true }),
    page({
      messages: [
        msg(54, { body: null, unavailable: true }),
        msg(56, { actor: "dispatch", action: "claim", body: null }),
      ],
      nextAfter: 56,
      support: review,
    }),
  );
  await thread.refresh();
  await assert.rejects(thread.send("message", "Wait here"));
  const data = await thread.refresh();
  assert.equal(data.messages.length, 52);
  assert.equal(data.messages[50].unavailable, true);
  assert.equal(data.support?.overdue, true);
  assert.ok(calls[1].path.endsWith("/5?after=50"));
  await assert.rejects(thread.send("escalate", "Please help"));
  assert.equal(calls.length, 2);
});
test("a lost response uses an identical key and body, then merges concurrent replies", async () => {
  const { thread, calls } = fixture(
    page(),
    Error("timeout"),
    msg(4),
    page({ messages: [msg(2, { actor: "dispatch" }), msg(4)], nextAfter: 4 }),
    msg(5),
  );
  await thread.refresh();
  await assert.rejects(thread.send("message", " At reception "));
  await assert.rejects(thread.send("message", "Different"));
  await thread.retry();
  assert.deepEqual(calls[1], calls[2]);
  assert.equal(thread.snapshot().nextAfter, 0);
  const result = await thread.refresh();
  assert.deepEqual(
    result.messages.map((m) => m.id),
    [2, 4],
  );
  await thread.send("message", "At reception");
  assert.notDeepEqual(calls[1].body, calls[4].body);
});
test("explicit escalation reopens only after server resolution", async () => {
  const resolved = {
    ...review,
    status: "resolved",
    overdue: false,
    closureReceipt: receipt(7),
  };
  const { thread, calls } = fixture(
    page({
      support: resolved,
      messages: [msg(7, { actor: "dispatch", action: "resolve" })],
      nextAfter: 7,
    }),
    msg(8, { action: "escalate" }),
    page({
      nextAfter: 8,
      messages: [msg(8, { action: "escalate" })],
      support: { ...review, status: "open" },
    }),
  );
  await thread.refresh();
  assert.equal(calls.length, 1);
  await thread.send("escalate", "At reception");
  await thread.refresh();
  await assert.rejects(thread.send("escalate", "Help again"));
  assert.equal(calls.length, 3);
});
test("invalid pages do not move the last good cursor", async () => {
  for (const patch of [
    { assignmentId: 4 },
    { shipmentId: 1 },
    { hasMore: true },
    { nextAfter: 99 },
    { messages: [msg(5), msg(4)], nextAfter: 4 },
    { messages: [msg(2, { action: "resolve" })], nextAfter: 2 },
    { support: { ...review, status: "resolved" } },
  ]) {
    const { thread } = fixture(page(), page(patch));
    await thread.refresh();
    await assert.rejects(thread.refresh());
    assert.equal(thread.snapshot().nextAfter, 0);
  }
});
test("rejects contact patterns, credentials, excess length and closed work before POST", async () => {
  const { thread, calls } = fixture(
    page(),
    page({ state: "delivered", canSend: false }),
  );
  await thread.refresh();
  for (const body of [
    "",
    "???",
    "OTP here",
    "call 123-456",
    "me@example.org",
    "https://example.org",
    "Hello\tthere",
    "A".repeat(501),
  ])
    await assert.rejects(thread.send("message", body));
  await thread.refresh();
  await assert.rejects(thread.send("message", "Hello"));
  assert.equal(calls.length, 2);
});
test("rejection clears scope, conflicts require reload and throttling prevents immediate replay", async () => {
  for (const status of [401, 403, 404, 409, 419, 422, 429]) {
    const { thread, calls } = fixture(
      page(),
      Object.assign(Error("hidden"), { status }),
    );
    await thread.refresh();
    await assert.rejects(thread.send("message", "At reception"), { status });
    if ([401, 403, 404, 419].includes(status))
      assert.throws(() => thread.snapshot());
    else if (status === 429) await assert.rejects(thread.retry(), { status });
    else await assert.rejects(thread.send("message", "New message"));
    assert.equal(calls.length, 2);
  }
});
test("disposal rejects late responses and overlapping requests", async () => {
  const { api, thread } = fixture(page());
  const load = thread.refresh();
  const overlap = thread.refresh();
  api.dispose();
  await assert.rejects(load);
  await assert.rejects(overlap);
  assert.throws(() => thread.snapshot());
});
const { post, get, token, csrf } = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
  token: vi.fn(),
  csrf: vi.fn(),
}));
vi.mock("expo-modules-core", () => ({ uuid: { v4: () => receipt(177) } }));
vi.mock("../src/infrastructure/api/client", () => ({
  createApiClient: () => ({ post, get }),
}));
vi.mock("../src/infrastructure/core/auth", () => ({
  getSessionToken: token,
  getSessionCsrfToken: csrf,
}));
test("customer writes use session CSRF and stop after account switch", async () => {
  const { customerConversations } =
    await import("../src/infrastructure/laravel/customer-conversations");
  token.mockResolvedValue("active");
  csrf.mockResolvedValue("csrf");
  get.mockResolvedValue({ data: page() });
  post.mockResolvedValue({ data: msg(1) });
  const api = await customerConversations(() => false);
  const thread = api.thread(5);
  await thread.refresh();
  await thread.send("message", "At reception");
  assert.deepEqual(post.mock.calls[0], [
    "/api/v1/mobile/customer/conversations/5",
    { requestId: receipt(177), action: "message", body: "At reception" },
    { headers: { "X-CSRF-Token": "csrf" } },
  ]);
  token.mockResolvedValue("other");
  await assert.rejects(thread.refresh(), { status: 401 });
  assert.throws(() => thread.snapshot());
});

test("a conflicting replay cannot replace a verified send or advance history", async () => {
  const { thread } = fixture(
    page(),
    msg(4),
    page({ messages: [msg(2), msg(4, { body: "Changed" })], nextAfter: 4 }),
  );
  await thread.refresh();
  await thread.send("message", "At reception");
  await assert.rejects(thread.refresh());
  assert.equal(thread.snapshot().nextAfter, 0);
  assert.deepEqual(thread.snapshot().messages, [msg(4)]);
});
test("private reads only acknowledge displayed incoming receipts and reload from zero", async () => {
  const received = { actor: "dispatch", unread: true, readAt: null };
  const { api, thread, calls } = fixture(
    {
      items: [{ ...summary, lastMessageId: 4, unreadCount: 3 }],
      hasMore: false,
    },
    page({
      messages: [
        msg(1),
        msg(2, received),
        msg(3, received),
        msg(4, { ...received, body: null, unavailable: true }),
      ],
      nextAfter: 4,
    }),
    { assignmentId: 5, receipts: [receipt(2)] },
    page({
      messages: [msg(2, { ...received, unread: false, readAt: at })],
      nextAfter: 2,
    }),
  );
  assert.equal((await api.list()).items[0].unreadCount, 3);
  await thread.refresh();
  for (const selection of [
    [],
    [receipt(1)],
    [receipt(2), receipt(2)],
    [receipt(4)],
    [receipt(8)],
  ])
    await assert.rejects(thread.acknowledge(selection));
  const state = await thread.acknowledge([receipt(2)]);
  assert.deepEqual(calls[2], {
    path: "/mobile/" + role + "/conversations/5/read",
    body: { receipts: [receipt(2)] },
  });
  assert.equal(state.messages[1].unread, false);
  assert.equal(state.messages[2].unread, true);
  const reloaded = await thread.refresh({ restart: true });
  assert.equal(reloaded.messages[0].readAt, at);
  assert.ok(calls[3].path.endsWith("?after=0"));
});
test("read timeout and incorrect assignment cannot clear the badge", async () => {
  const { thread, calls } = fixture(
    page({
      messages: [msg(1, { actor: "dispatch", unread: true, readAt: null })],
      nextAfter: 1,
    }),
    Error("timeout"),
    { assignmentId: 7, receipts: [receipt(1)] },
  );
  await thread.refresh();
  await assert.rejects(thread.acknowledge([receipt(1)]));
  await assert.rejects(thread.acknowledge([receipt(1)]));
  assert.deepEqual(calls[1], calls[2]);
  assert.equal(thread.snapshot().messages[0].unread, true);
});
test("reject a read timestamp attributed to the sender", async () => {
  const { thread } = fixture(
    page({ messages: [msg(1, { unread: false, readAt: at })], nextAfter: 1 }),
  );
  await assert.rejects(thread.refresh());
});

vi.mock("react-native",()=>({AppState:{currentState:"active"}}));
