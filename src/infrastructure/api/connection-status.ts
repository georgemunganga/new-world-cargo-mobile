type Notice = "offline" | "slow" | null;

export function createConnectionStatus() {
  let notice: Notice = null;
  const checks = new Set<() => void>();
  let nextCheck = 0;
  let network: "online" | "checking" | "confirming" | "offline" = "online";
  let active = true;
  let lastResponse = -Infinity;
  let offlineMutedUntil = 0;
  let generation = 0;
  let pendingSlow = 0;
  let mutedUntil = 0;
  let debounce: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  function publish(next: Notice) {
    if (notice === next) return;
    notice = next;
    listeners.forEach((listener) => listener());
  }

  function dismiss() {
    if (notice === "offline") offlineMutedUntil = Date.now() + 60000;
    publish(null);
  }

  function setOnline(online: boolean | null) {
    if (!active) return;
    if (online !== false) {
      // Unknown reachability during a handover is not evidence of an outage.
      if (network === "online" || (online === null && network === "offline"))
        return;
      clearTimeout(debounce);
      network = "online";
      publish(null);
      return;
    }
    if (network === "confirming") {
      network = "offline";
      if (Date.now() >= offlineMutedUntil) publish("offline");
    } else if (network === "online") {
      network = "checking";
      debounce = setTimeout(() => {
        // A refresh delivers a second reading via the NetInfo subscription.
        // Elapsed time alone must never classify a device as offline.
        network = "confirming";
        checks.forEach((check) => check());
      }, 6000);
    }
  }

  function setActive(next: boolean) {
    if (active === next) return;
    active = next;
    generation++;
    clearTimeout(debounce);
    if (network !== "offline") network = "online";
  }

  async function monitor<T>(
    request: Promise<T>,
    kind: "request" | "upload" = "request",
  ): Promise<T> {
    const started = generation;
    let slow = false;
    const timer = setTimeout(
      () => {
        if (!active || started !== generation || network !== "online") return;
        // A recent response suggests one slow operation, not a general outage.
        if (Date.now() - lastResponse < 5000) return;
        slow = true;
        pendingSlow++;
        // Polling and concurrent requests should not keep interrupting the user.
        if (pendingSlow === 1 && Date.now() >= mutedUntil) {
          mutedUntil = Date.now() + 120000;
          publish("slow");
        }
      },
      kind === "upload" ? 30000 : 12000,
    );
    try {
      const response = await request;
      lastResponse = Date.now();
      if (network === "checking" || network === "confirming") setOnline(true);
      return response;
    } catch (error) {
      if (
        (error as Error | null)?.name !== "AbortError" &&
        Date.now() >= nextCheck
      ) {
        nextCheck = Date.now() + 5000;
        checks.forEach((check) => check());
      }
      throw error;
    } finally {
      clearTimeout(timer);
      if (slow && --pendingSlow === 0 && notice === "slow") dismiss();
    }
  }

  return {
    setActive,
    isOnline: () => network !== "offline",
    onRecheck(check: () => void) {
      checks.add(check);
      return () => {
        checks.delete(check);
      };
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => notice,
    dismiss,
    setOnline,
    monitor,
  };
}

export const connectionStatus = createConnectionStatus();

export function monitoredFetch(url: string, options: RequestInit) {
  return connectionStatus.monitor(fetch(url, options));
}
