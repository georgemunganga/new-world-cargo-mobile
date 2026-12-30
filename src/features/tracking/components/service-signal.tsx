import {
  createContext,
  useState,
  useEffect,
  useContext,
  useMemo,
  type PropsWithChildren,
} from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { mobileEnv } from "@/src/infrastructure/config/env";
import {
  getSessionToken,
  setSessionCsrfToken,
} from "@/src/infrastructure/core/auth";
import { MobileApiError } from "@/src/infrastructure/api/errors";
import { apiClient } from "@/src/infrastructure/api/client";
import { realtime, type Ticket } from "@/src/infrastructure/realtime";

async function ticket() {
  const issue = async () =>
    (
      await apiClient.post<{ data: Ticket }>(
        "/api/v1/mobile/customer/realtime/token",
        {},
      )
    ).data;
  const token = await getSessionToken();
  try {
    return await issue();
  } catch (error) {
    if (
      !(error instanceof MobileApiError) ||
      error.options.status !== 419 ||
      !token
    )
      throw error;
    const session = await apiClient.get<{
      meta?: { mobileSession?: { csrfToken?: string } };
    }>("/api/v1/session");
    const csrf = session.meta?.mobileSession?.csrfToken;
    if (!csrf || token !== (await getSessionToken())) throw error;
    await setSessionCsrfToken(csrf);
    return issue();
  }
}
type Subscriber = (event: Record<string, unknown>) => void;
const Context = createContext({
  connected: false,
  listeners: new Set<Subscriber>(),
});
export const useSignals = () => useContext(Context);
export function ServiceSignals({ children }: PropsWithChildren) {
  const { customer, isRestoring } = useCustomerAuth();
  const id = isRestoring ? undefined : customer?.id;
  const client = useQueryClient();
  const listeners = useMemo(() => new Set<Subscriber>(), [id]);
  const [session, set] = useState<Set<Subscriber>>();
  useEffect(() => {
    if (!id || mobileEnv.apiMode !== "laravel") return;
    let stop: (() => void) | undefined;
    function change(state: string) {
      if (state !== "active") {
        stop?.();
        stop = undefined;
        set(undefined);
        return;
      }
      if (stop) return;
      stop = realtime({
        base: mobileEnv.apiBaseUrl,
        ticket,
        status: (value) => set(value ? listeners : undefined),
        signal: (event) => listeners.forEach((fn) => fn(event)),
        refresh: () => {
          for (const key of [
            "customer-dashboard",
            "notifications",
            "shipment",
            "shipments",
            "bookings",
          ])
            void client.invalidateQueries(
              { queryKey: [key] },
              { cancelRefetch: false },
            );
        },
      });
    }
    change(AppState.currentState);
    const subscription = AppState.addEventListener("change", change);
    return () => {
      subscription.remove();
      stop?.();
      listeners.clear();
    };
  }, [id, listeners, client]);
  return (
    <Context.Provider
      value={{ connected: !!id && session === listeners, listeners }}
    >
      {children}
    </Context.Provider>
  );
}
