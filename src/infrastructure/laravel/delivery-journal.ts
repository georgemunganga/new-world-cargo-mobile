// An interruption marker, never a queue of commands to replay.
type Store = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};
type Marker = {
  id: number;
  shipmentId: number;
  revision: number;
  state: string;
  action: string;
  after: number;
  startedAt: number;
};
const locks = new Set<string>();
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
const actions: Record<string, Record<string, string[]>> = {
  customer: { awaiting_customer: ["confirm"] },
  agent: {
    agent_offer: ["accept", "decline"],
    assigned: ["collect"],
    collected: ["release"],
  },
  driver: {
    driver_offer: ["accept", "decline"],
    handover: ["receive"],
    in_transit: ["present"],
  },
};
export function deliveryJournal(
  store: Store,
  scope: string,
  role: "agent" | "driver" | "customer",
  account: string,
  cancelled: () => boolean,
) {
  if (
    !/^[A-Za-z0-9.-]+$/.test(scope) ||
    !/^\d+$/.test(account) ||
    !positive(Number(account)) ||
    typeof cancelled !== "function"
  )
    throw Error("Verify your delivery session.");
  const key = ["nwc", "delivery", "v1", scope, role, account].join(".");
  const limit = 10;
  const reviewedRecords = new WeakSet<Marker>();
  function active() {
    if (cancelled()) throw Error("Delivery session ended.");
  }
  function marker(row: Marker) {
    if (
      !positive(row?.id) ||
      !positive(row.startedAt) ||
      !positive(row.shipmentId) ||
      !positive(row.revision) ||
      !Number.isSafeInteger(row.after) ||
      row.after < 0 ||
      typeof row.state !== "string" ||
      !Object.prototype.hasOwnProperty.call(actions[role], row.state) ||
      !actions[role][row.state].includes(row.action)
    )
      throw Error("Invalid delivery recovery record.");
    const { id, shipmentId, revision, state, action, after, startedAt } = row;
    return { id, shipmentId, revision, state, action, after, startedAt };
  }
  async function save(rows: Marker[]) {
    if (rows.length) await store.setItemAsync(key, JSON.stringify(rows));
    else await store.deleteItemAsync(key);
  }
  async function locked<T>(task: (rows: Marker[]) => Promise<T>) {
    active();
    if (locks.has(key)) throw Error("Another delivery check is in progress.");
    locks.add(key);
    try {
      const raw = await store.getItemAsync(key);
      active();
      const data = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(data) || data.length > limit)
        throw Error("Check stored deliveries with dispatch.");
      const rows = data.map(marker);
      if (new Set(rows.map((r) => r.id)).size !== rows.length)
        throw Error("Conflicting delivery records.");
      const result = await task(rows);
      active();
      return result;
    } finally {
      locks.delete(key);
    }
  }
  const pending = () => locked(async (rows) => rows);
  function submit<T>(
    item: Omit<Marker, "after" | "startedAt">,
    prepare: () => Promise<() => Promise<T>>,
  ) {
    return locked(async (rows) => {
      const current = marker({ ...item, after: 0, startedAt: Date.now() });
      if (
        rows.some(
          (r) => r.shipmentId === current.shipmentId || r.id === current.id,
        )
      )
        throw Error("Review the interrupted delivery first.");
      if (rows.length >= limit)
        throw Error("Review pending deliveries before continuing.");
      const write = await prepare();
      active();
      await save([...rows, current]);
      active();
      // Never convert a confirmed server result into a failed delivery because
      // cleanup failed. A remaining marker can be inspected again.
      const result = await write();
      await save(rows).catch(() => {});
      return result;
    });
  }
  function inspect<T extends { status: string; after?: number }>(
    id: number,
    read: (row: Marker) => Promise<T>,
  ) {
    return locked(async (rows) => {
      const row = rows.find((r) => r.id === id);
      if (!row) throw Error("No interrupted delivery found.");
      const result = await read({ ...row });
      active();
      if (result.status === "more" || result.status === "unconfirmed") {
        if (
          typeof result.after !== "number" ||
          !Number.isSafeInteger(result.after) ||
          result.after < row.after ||
          (result.status === "more" && result.after === row.after)
        )
          throw Error("Invalid recovery cursor.");
        row.after = result.after;
        await save(rows);
      }
      const record = Object.freeze({ ...row });
      if (result.status !== "more") reviewedRecords.add(record);
      return { record, result };
    });
  }
  function finish(reviewed: Marker, confirmed: boolean) {
    return locked(async (rows) => {
      if (
        confirmed !== true ||
        !reviewedRecords.has(reviewed) ||
        !rows.some(
          (row) => JSON.stringify(row) === JSON.stringify(marker(reviewed)),
        )
      )
        throw Error("Review the current recovery record before clearing it.");
      await save(rows.filter((row) => row.id !== reviewed.id));
      reviewedRecords.delete(reviewed);
    });
  }
  return { pending, submit, inspect, finish };
}
