type Notice = "offline" | "slow" | null;

export function createConnectionStatus() {
  let notice: Notice = null;
  const checks = new Set<() => void>();
  let nextCheck = 0;
  let offline = false;
  let pendingSlow = 0;
  let mutedUntil = 0;
  let debounce: ReturnType<typeof setTimeout> | undefined;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  function publish(next: Notice) {
    if (notice === next) return;
    clearTimeout(expiry);
    notice = next;
    if (next) expiry = setTimeout(dismiss, 6500);
    listeners.forEach((listener) => listener());
  }

  function dismiss() {
    publish(null);
  }

  function setOnline(online: boolean) {
    if (offline === !online) return;
    offline = !online;
    clearTimeout(debounce);
    dismiss();
    if (offline) debounce = setTimeout(() => publish("offline"), 1500);
  }

  async function monitor<T>(request: Promise<T>): Promise<T> {
    let slow = false;
    const timer = setTimeout(() => {
      slow = true;
      pendingSlow++;
      // Polling and concurrent requests should not keep interrupting the user.
      if (!offline && pendingSlow === 1 && Date.now() >= mutedUntil) {
        mutedUntil = Date.now() + 60000;
        publish("slow");
      }
    }, 8000);
    try {
      return await request;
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
    onFailure(check: () => void) {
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
