import { test, vi } from "vitest";
import assert from "node:assert/strict";
import { deliveryConversations } from "../src/infrastructure/laravel/delivery-conversations";
import { realtime, subscribeRefresh } from "../src/infrastructure/realtime";
const role = "customer";
function clock(t: { onTestFinished: (fn: () => void) => void }) {
  vi.useFakeTimers();
  t.onTestFinished(() => {
    vi.useRealTimers();
  });
  return async (ms = 0) => {
    await vi.advanceTimersByTimeAsync(ms);
  };
}
const info = {
  assignmentId: 5,
  shipmentId: 9,
  state: "assigned",
  canSend: true,
};
const inbox = (unreadCount = 1) => ({
  items: [{ ...info, lastMessageId: 1, unreadCount }],
  hasMore: false,
});
const at = "2026-12-31T15:00:00Z";
const message = (id: number, unread = true) => ({
  id,
  receipt: "98089ac4-22d5-45d6-a715-" + String(id).padStart(12, "0"),
  actor: "dispatch",
  action: "message",
  body: "At reception",
  occurredAt: at,
  unavailable: false,
  unread,
  readAt: unread ? null : at,
});
const history = (id: number, more = false, unread = true) => ({
  ...info,
  messages: [message(id, unread)],
  support: null,
  nextAfter: id,
  hasMore: more,
});
function setup(...responses: unknown[]) {
  const paths: string[] = [];
  const failures: { status?: number }[] = [];
  const seen: number[] = [];
  let hint: (value: boolean) => void = () => {};
  let visibility: (value: boolean) => void = () => {};
  let removed = 0;
  const api = deliveryConversations(
    role,
    async (path, body) => {
      assert.equal(body, undefined);
      paths.push(path);
      const next = responses.shift();
      if (next instanceof Error) throw next;
      return next;
    },
    () => {
      throw Error("Unexpected write");
    },
    () => false,
    (fn) => {
      hint = fn;
      return () => {
        removed++;
      };
    },
    (fn) => {
      visibility = fn;
      return () => {
        removed++;
      };
    },
  );
  const view = api.watch(
    5,
    (data) => seen.push(data.history?.nextAfter ?? 0),
    (failure) => failures.push(failure),
  );
  return {
    api,
    view,
    seen,
    paths,
    failures,
    hint,
    visibility,
    removed: () => removed,
  };
}
test("coalesces refresh bursts and catches a private read without a new message", async (t) => {
  const tick = clock(t);
  const h = setup(inbox(), history(1), inbox(0), history(1, false, false));
  await tick();
  for (let n = 0; n < 500; n++) h.hint(false);
  await tick(2999);
  assert.equal(h.paths.length, 2);
  await tick(1);
  assert.equal(h.paths.length, 4);
  assert.ok(h.paths[3].endsWith("after=0"));
  assert.equal(h.api.thread(5).snapshot().messages[0].unread, false);
  h.view.stop();
  h.hint(false);
  await tick(5000);
  assert.equal(h.removed(), 2);
  assert.equal(h.paths.length, 4);
});
test("foreground replays history and drops in-flight responses after background", async (t) => {
  const tick = clock(t);
  let finish!: (data: unknown) => void;
  const h = setup(
    new Promise((done) => {
      finish = done;
    }),
    inbox(),
    history(1),
  );
  await tick();
  h.visibility(false);
  finish(inbox());
  h.hint(true);
  await tick(6000);
  assert.deepEqual(h.seen, []);
  assert.equal(h.paths.length, 1);
  h.visibility(true);
  await tick(3000);
  assert.deepEqual(h.seen, [1]);
  h.api.dispose();
});
test("three page budget continues at the last committed cursor without publishing reads", async (t) => {
  const tick = clock(t);
  const h = setup(
    inbox(),
    history(1, true),
    history(2, true),
    history(3, true),
    inbox(),
    history(4),
  );
  await tick();
  assert.deepEqual(h.seen, [3]);
  await tick(3000);
  assert.ok(h.paths[5].endsWith("after=3"));
  assert.deepEqual(h.seen, [3, 4]);
  assert.equal(h.api.thread(5).snapshot().messages.length, 4);
  h.api.dispose();
});
test("honors retry-after then clears the entire session on revoked access", async (t) => {
  const tick = clock(t);
  const h = setup(
    Object.assign(Error("throttle"), { status: 429, retryAfter: 8 }),
    inbox(),
    Object.assign(Error("revoked"), { status: 403 }),
  );
  await tick();
  h.hint(true);
  await tick(7999);
  assert.equal(h.paths.length, 1);
  await tick(1);
  assert.deepEqual(
    h.failures.map((f) => f.status),
    [429, 403],
  );
  assert.equal(h.removed(), 2);
  assert.throws(() => h.api.thread(5));
  assert.deepEqual(h.seen, []);
});
test("switching to list only ignores the prior assignment response", async (t) => {
  const tick = clock(t);
  let finish!: (data: unknown) => void;
  const h = setup(
    new Promise((done) => {
      finish = done;
    }),
    inbox(),
  );
  await tick();
  let updates = 0;
  const view = h.api.watch(
    null,
    (data) => {
      assert.equal(data.history, null);
      updates++;
    },
    () => assert.fail(),
  );
  finish(inbox());
  await tick(1);
  assert.equal(updates, 1);
  assert.equal(h.paths.length, 2);
  assert.deepEqual(h.seen, []);
  view.stop();
});
test("relay emits one reconnect flag and never forwards location or message content", async (t) => {
  const tick = clock(t);
  const hints: boolean[] = [];
  const off = subscribeRefresh((flag) => hints.push(flag));
  let socket!: WebSocket;
  class FakeSocket {
    constructor() {
      socket = this as unknown as WebSocket;
    }
    send() {}
    close() {}
  }
  const close = realtime({
    base: "https://example.org/api/v1",
    Socket: FakeSocket as unknown as typeof WebSocket,
    ticket: async () => ({
      url: "wss://example.org/connection/websocket",
      token: "short-lived",
      expiresIn: 300,
    }),
    signal: () => {},
    status: () => {},
    refresh: () => {},
  });
  await tick();
  socket.onopen?.({} as Event);
  const emit = (frame: unknown) =>
    socket.onmessage?.({ data: JSON.stringify(frame) } as MessageEvent);
  emit({ id: 1, connect: {} });
  emit({ push: { pub: { data: { type: "refresh", body: "ignored" } } } });
  await tick(400);
  assert.deepEqual(hints, [true]);
  emit({ push: { pub: { data: { type: "location.live" } } } });
  await tick(400);
  assert.deepEqual(hints, [true]);
  emit({ push: { pub: { data: { type: "refresh" } } } });
  await tick(400);
  assert.deepEqual(hints, [true, false]);
  off();
  close();
});
test("a failed second page continues from the first receipt on the next hint", async (t) => {
  const tick = clock(t);
  const h = setup(
    inbox(),
    history(1, true),
    Error("offline"),
    inbox(),
    history(2),
  );
  await tick();
  assert.equal(h.failures.length, 1);
  assert.deepEqual(h.seen, []);
  assert.equal(h.api.thread(5).snapshot().nextAfter, 1);
  h.hint(false);
  await tick(3000);
  assert.ok(h.paths[4].endsWith("after=1"));
  assert.deepEqual(h.seen, [2]);
  h.api.dispose();
});
test("reconnect wins over ordinary hints without marking anything read", async (t) => {
  const tick = clock(t);
  const h = setup(inbox(), history(1), inbox(), history(1));
  await tick();
  h.hint(false);
  h.hint(true);
  h.hint(false);
  await tick(3000);
  assert.ok(h.paths[3].endsWith("after=0"));
  assert.deepEqual(h.seen, [1, 1]);
  assert.equal(h.api.thread(5).snapshot().messages[0].unread, true);
  h.api.dispose();
});
