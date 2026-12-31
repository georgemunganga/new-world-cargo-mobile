type Role = "customer" | "driver" | "agent";
type Write = {
  requestId: string;
  action: "message" | "escalate";
  body: string;
};
type Transport = (
  path: string,
  body?: Write | { receipts: string[] },
) => Promise<unknown>;
type Summary = {
  assignmentId: number;
  shipmentId: number;
  state: string;
  canSend: boolean;
};
type Message = {
  id: number;
  receipt: string;
  actor: Role | "dispatch";
  action: Write["action"] | "claim" | "resolve";
  body: string | null;
  unavailable: boolean;
  occurredAt: string;
  unread?: boolean;
  readAt?: string | null;
};
type Review = {
  id: number;
  status: "open" | "claimed" | "resolved";
  reviewBy: string;
  overdue: boolean;
  closureReceipt: string | null;
};
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const validId = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0;
const time = (v: unknown) =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
const roles = ["customer", "agent", "driver", "dispatch"];
function check(
  ok: unknown,
  reason = "Invalid conversation response",
): asserts ok {
  if (!ok) throw Error(reason);
}

function summary(row: Summary) {
  check(
    validId(row?.assignmentId) &&
      validId(row.shipmentId) &&
      typeof row.canSend === "boolean" &&
      [
        "assigned",
        "collected",
        "handover",
        "in_transit",
        "awaiting_customer",
        "delivered",
        "released",
        "returned",
      ].includes(row.state),
  );
  const { assignmentId, shipmentId, state, canSend } = row;
  return {
    assignmentId,
    shipmentId,
    state,
    canSend: canSend && !["returned", "delivered", "released"].includes(state),
  };
}
function message(row: Message) {
  check(
    validId(row?.id) &&
      typeof row.receipt === "string" &&
      uuid.test(row.receipt) &&
      roles.includes(row.actor) &&
      (row.actor === "dispatch"
        ? ["message", "claim", "resolve"]
        : ["message", "escalate"]
      ).includes(row.action) &&
      time(row.occurredAt) &&
      typeof row.unavailable === "boolean",
  );
  const { id, receipt, actor, action, occurredAt, unavailable, body } = row;
  check(
    unavailable || action === "claim"
      ? body === null
      : typeof body === "string" &&
          !!body.trim() &&
          Array.from(body).length <= 500,
  );
  return { id, receipt, actor, action, occurredAt, unavailable, body };
}
function review(value: Review | null) {
  if (value === null) return null;
  check(
    validId(value?.id) &&
      ["open", "claimed", "resolved"].includes(value.status) &&
      time(value.reviewBy) &&
      typeof value.overdue === "boolean",
  );
  const { id, status, reviewBy, overdue, closureReceipt } = value;
  check(
    status === "resolved"
      ? !overdue &&
          typeof closureReceipt === "string" &&
          uuid.test(closureReceipt)
      : closureReceipt === null,
  );
  return { id, status, reviewBy, overdue, closureReceipt };
}
function textBody(input: string) {
  check(typeof input === "string", "Enter a message.");
  const body = input.trim();
  check(
    Array.from(body).length <= 500 &&
      /[\p{L}\p{N}]/u.test(body) &&
      !/[\x00-\x09\x0B-\x1F\x7F]|https?:\/\/|www\.|@|(?:\d[\s().+-]*){6}|\b(?:otp|pin|password)\b/iu.test(
        body,
      ),
    "Use up to 500 characters. Leave out contact details, codes, links and private information.",
  );
  return body;
}

// One instance per authenticated grant. Keep text and retry keys in memory only.
export function deliveryConversations(
  role: Role,
  transport: Transport,
  newId: () => string,
  cancelled: () => boolean,
) {
  const base = "/mobile/" + role + "/conversations";
  const threads = new Map<number, ReturnType<typeof open>>();
  let closed = false;
  let retryAt = 0;
  function dispose() {
    closed = true;
    for (const thread of threads.values()) thread.clear();
    threads.clear();
  }
  function active() {
    if (cancelled()) dispose();
    check(!closed, "Conversation session ended");
  }
  async function request(path: string, body?: Write | { receipts: string[] }) {
    active();
    if (Date.now() < retryAt)
      throw Object.assign(Error("Wait before retrying"), {
        status: 429,
        retryAt,
      });
    try {
      const data = await transport(base + path, body);
      active();
      return data;
    } catch (error) {
      const e = error as {
        status?: number;
        options?: { status?: number };
        retryAfter?: number;
      };
      const status = e?.status ?? e?.options?.status;
      if (status === 401 || status === 403 || status === 419) dispose();
      if (status === 429)
        retryAt =
          Date.now() + 1000 * (validId(e.retryAfter) ? e.retryAfter : 60);
      throw Object.assign(Error("Conversation request failed"), {
        status,
        retryAt,
      });
    }
  }
  async function list(before?: number) {
    check(before === undefined || validId(before), "Invalid assignment cursor");
    const page = (await request(
      before === undefined ? "" : "?before=" + before,
    )) as {
      items: (Summary & { lastMessageId: number; unreadCount?: number })[];
      hasMore: boolean;
    };
    active();
    check(
      Array.isArray(page?.items) &&
        page.items.length <= 25 &&
        typeof page.hasMore === "boolean" &&
        (!page.hasMore || page.items.length > 0),
    );
    let prev = before ?? Infinity;
    const items = page.items.map((row) => {
      const item = summary(row);
      check(
        item.assignmentId < prev &&
          (row.unreadCount === undefined ||
            row.unreadCount === 0 ||
            validId(row.unreadCount)) &&
          (row.lastMessageId === 0 || validId(row.lastMessageId)),
      );
      prev = item.assignmentId;
      return {
        ...item,
        lastMessageId: row.lastMessageId,
        unreadCount: row.unreadCount,
      };
    });
    return {
      items,
      hasMore: page.hasMore,
      nextBefore: page.hasMore ? prev : null,
    };
  }
  function open(id: number) {
    let after = 0,
      busy = false,
      stopped = false,
      more = true;
    let assignment: Summary | undefined;
    let support: Review | null = null;
    let pending: Write | undefined;
    let messages = new Map<string, Message>();
    function clear() {
      if (stopped) return;
      stopped = true;
      pending = undefined;
      messages.clear();
      assignment = undefined;
      support = null;
      threads.delete(id);
    }
    async function run<T>(fn: () => Promise<T>, writing = false) {
      active();
      check(!busy && !stopped, "Conversation busy or closed");
      busy = true;
      try {
        return await fn();
      } catch (e) {
        if (cancelled()) dispose();
        const status = (e as { status?: number }).status;
        if (status === 404) clear();
        if (writing && (status === 409 || status === 422)) {
          pending = undefined;
          more = true;
        }
        throw e;
      } finally {
        busy = false;
      }
    }
    function snapshot() {
      active();
      check(!stopped, "Conversation closed");
      return {
        assignment: assignment && { ...assignment },
        support: support && { ...support },
        messages: [...messages.values()]
          .sort((a, b) => a.id - b.id)
          .map((m) => ({ ...m })),
        nextAfter: after,
        hasMore: more,
        canRetry: !!pending,
      };
    }
    function merge(
      target: Map<string, Message>,
      ids: Map<number, string>,
      row: Message,
    ) {
      const old = target.get(row.receipt);
      check(
        !old ||
          (old.id === row.id &&
            old.actor === row.actor &&
            old.action === row.action &&
            old.occurredAt === row.occurredAt &&
            (old.unavailable || row.unavailable || old.body === row.body)),
      );
      check(!ids.has(row.id) || ids.get(row.id) === row.receipt);
      ids.set(row.id, row.receipt);
      target.set(row.receipt, row);
    }
    function receiptIndex() {
      return new Map([...messages.values()].map((m) => [m.id, m.receipt]));
    }
    function refresh(options: { restart?: boolean } = {}) {
      return run(async () => {
        const start = options.restart ? 0 : after;
        const page = (await request(
          "/" + id + "?after=" + start,
        )) as Summary & {
          messages: Message[];
          hasMore: boolean;
          nextAfter: number;
          support: Review | null;
        };
        active();
        check(!stopped);
        const info = summary(page);
        check(
          info.assignmentId === id &&
            (!assignment || assignment.shipmentId === info.shipmentId) &&
            Array.isArray(page.messages) &&
            page.messages.length <= 50 &&
            typeof page.hasMore === "boolean" &&
            (!page.hasMore || page.messages.length > 0),
        );
        const next = options.restart
          ? new Map<string, Message>()
          : new Map(messages);
        const ids = options.restart
          ? new Map<number, string>()
          : receiptIndex();
        let cursor = start;
        for (const raw of page.messages) {
          const row = message(raw);
          check(row.id > cursor);
          if (raw.unread !== undefined || raw.readAt !== undefined) {
            check(
              typeof raw.unread === "boolean" &&
                (raw.readAt === null || time(raw.readAt)) &&
                (row.actor === role
                  ? !raw.unread && raw.readAt === null
                  : raw.unread === (raw.readAt === null)),
            );
            merge(next, ids, {
              ...row,
              unread: raw.unread,
              readAt: raw.readAt,
            });
          } else merge(next, ids, row);
          cursor = row.id;
        }
        check(cursor === page.nextAfter);
        support = review(page.support);
        assignment = info;
        after = cursor;
        more = page.hasMore;
        messages = next;
        return snapshot();
      });
    }
    async function commit(payload: Write) {
      const row = message((await request("/" + id, payload)) as Message);
      active();
      check(
        !stopped &&
          row.actor === role &&
          row.action === payload.action &&
          row.body === payload.body &&
          !row.unavailable,
      );
      // A POST may jump over concurrent replies. Only history can move after.
      merge(messages, receiptIndex(), row);
      pending = undefined;
      if (row.action === "escalate") more = true;
      return { ...row };
    }
    function send(action: Write["action"], body: string) {
      return run(async () => {
        check(
          !pending && !more && assignment?.canSend,
          "Refresh the conversation or resolve the pending send first.",
        );
        check(
          action === "message" ||
            (action === "escalate" &&
              (!support || support.status === "resolved")),
          "Dispatch is already reviewing this delivery or the action is unavailable.",
        );
        const text = textBody(body);
        const requestId = newId();
        check(uuid.test(requestId), "Invalid request identifier");
        pending = Object.freeze({ requestId, action, body: text });
        return commit(pending);
      }, true);
    }
    function retry() {
      return run(async () => {
        check(pending, "No pending message");
        return commit(pending);
      }, true);
    }
    function acknowledge(receipts: string[]) {
      return run(async () => {
        check(
          Array.isArray(receipts) &&
            receipts.length >= 1 &&
            receipts.length <= 50 &&
            new Set(receipts).size === receipts.length &&
            receipts.every((receipt) => {
              const item = messages.get(receipt);
              return (
                item &&
                item.actor !== role &&
                !item.unavailable &&
                item.unread === true
              );
            }),
          "Select displayed incoming messages only.",
        );
        const batch = [...receipts];
        const result = (await request("/" + id + "/read", {
          receipts: batch,
        })) as { assignmentId: number; receipts: string[] };
        active();
        check(
          !stopped &&
            result?.assignmentId === id &&
            Array.isArray(result.receipts) &&
            result.receipts.length === batch.length &&
            batch.every((key) => result.receipts.includes(key)),
        );
        for (const receipt of batch) {
          const item = messages.get(receipt)!;
          messages.set(receipt, { ...item, unread: false });
        }
        return snapshot();
      });
    }
    return { refresh, snapshot, send, retry, acknowledge, clear };
  }
  function thread(id: number) {
    active();
    check(validId(id), "Invalid assignment");
    const session = threads.get(id) ?? open(id);
    threads.set(id, session);
    return session;
  }
  return { audience: [...roles], list, thread, dispose };
}
