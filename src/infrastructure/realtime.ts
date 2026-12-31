// Local invalidation only. No socket data or account identifiers cross this boundary.
const refreshListeners = new Set<(restart: boolean) => void>();
export function subscribeRefresh(listener: (restart: boolean) => void) {
  refreshListeners.add(listener);
  return () => {
    refreshListeners.delete(listener);
  };
}
// Centrifugo JSON transport. Only the short-lived connection ticket goes on the wire.
type Ticket = { url: string; token: string; expiresIn: number };
type Options = {
  base: string;
  ticket: () => Promise<Ticket>;
  signal: (event: Record<string, unknown>) => void;
  refresh: () => void;
  status: (connected: boolean) => void;
  Socket?: typeof WebSocket;
};
type Timer = ReturnType<typeof setTimeout>;
function ticketUrl(base: string, ticket: Ticket) {
  const origin = /^https:\/\/([a-z0-9.-]+)(?:\/|$)/i.exec(base || "")?.[1];
  if (
    !origin ||
    ticket?.url !== "wss://" + origin + "/connection/websocket" ||
    typeof ticket.token !== "string" ||
    !ticket.token ||
    !Number.isFinite(ticket.expiresIn) ||
    ticket.expiresIn <= 0
  )
    throw Error("Invalid connection ticket");
  return ticket.url;
}
export function realtime({
  base,
  ticket,
  signal,
  refresh,
  status,
  Socket = WebSocket,
}: Options) {
  let disposed = false,
    socket: WebSocket | null = null,
    retry: Timer,
    renewal: Timer,
    watchdog: Timer,
    queued: Timer | null = null,
    fallback: Timer;
  let delay = 2000,
    connected = false,
    sequence = 0;
  let replay = false;
  function reconcile(restart = false) {
    replay = replay || restart;
    if (disposed || queued) return;
    queued = setTimeout(() => {
      queued = null;
      if (disposed) return;
      const restartHistory = replay;
      replay = false;
      refresh();
      if (!disposed) {
        for (const listener of refreshListeners) listener(restartHistory);
      }
    }, 400);
  }
  function poll() {
    fallback = setTimeout(
      () => {
        reconcile();
        poll();
      },
      (connected ? 90000 : 30000) + Math.random() * 3000,
    );
  }
  function close() {
    clearTimeout(renewal);
    clearTimeout(watchdog);
    const old = socket;
    socket = null;
    if (old) {
      old.onclose = null;
      old.onerror = null;
      old.close();
    }
    if (connected) {
      connected = false;
      status(false);
    }
  }
  function reconnect(error?: unknown) {
    const failure = error as {
      status?: number;
      options?: { status?: number };
      retryAfter?: number;
    };
    if (disposed) return;
    close();
    clearTimeout(retry);
    const code = failure?.status ?? failure?.options?.status;
    if (code === 401 || code === 403) {
      reconcile();
      return;
    }
    const wait = Math.max(
      delay,
      code === 429 ? (Number(failure.retryAfter) || 60) * 1000 : 0,
    );
    retry = setTimeout(connect, wait + Math.random() * 1000);
    delay = Math.min(60000, delay * 2);
  }
  async function connect() {
    try {
      const initial = await ticket();
      if (disposed) return;
      const ws = (socket = new Socket(ticketUrl(base, initial)));
      const valid = () => !disposed && socket === ws;
      const reset = () => {
        clearTimeout(watchdog);
        watchdog = setTimeout(reconnect, 65000);
      };
      let pending: number;
      function authenticate(data: Ticket, kind: "connect" | "refresh") {
        ticketUrl(base, data);
        pending = ++sequence;
        ws.send(JSON.stringify({ id: pending, [kind]: { token: data.token } }));
        clearTimeout(renewal);
        renewal = setTimeout(
          async () => {
            try {
              const next = await ticket();
              if (valid()) authenticate(next, "refresh");
            } catch (error) {
              if (valid()) reconnect(error);
            }
          },
          Math.max(5000, (data.expiresIn - 45) * 1000),
        );
      }
      watchdog = setTimeout(reconnect, 15000);
      ws.onopen = () => {
        if (valid()) authenticate(initial, "connect");
      };
      ws.onerror = ws.onclose = () => {
        if (valid()) reconnect();
      };
      ws.onmessage = ({ data }) => {
        if (!valid()) return;
        try {
          for (const line of data.split("\n").filter(Boolean)) {
            const message = JSON.parse(line);
            if (
              message.error ||
              message.push?.disconnect ||
              message.push?.unsubscribe
            ) {
              reconnect();
              return;
            }
            if (message.id === pending && message.connect) {
              connected = true;
              delay = 2000;
              status(true);
              reconcile(true);
            }
            if (!connected) continue;
            reset();
            if (!Object.keys(message).length) {
              ws.send("{}");
              continue;
            }
            const event = message.push?.pub?.data;
            if (event?.type === "refresh") reconcile();
            else if (
              typeof event?.type === "string" &&
              event.type.startsWith("location.")
            )
              signal(event);
          }
        } catch {
          reconnect();
        }
      };
    } catch (error) {
      reconnect(error);
    }
  }
  poll();
  void connect();
  return () => {
    disposed = true;
    clearTimeout(retry);
    if (queued) clearTimeout(queued);
    clearTimeout(fallback);
    close();
  };
}
export { ticketUrl, type Ticket };
