import { AppState } from "react-native";
import { subscribeRefresh } from "../realtime";
import { uuid } from "expo-modules-core";
import { createApiClient } from "@/src/infrastructure/api/client";
import {
  getSessionCsrfToken,
  getSessionToken,
} from "@/src/infrastructure/core/auth";
import { deliveryConversations } from "./delivery-conversations";

export async function customerConversations(cancelled: () => boolean) {
  const token = await getSessionToken();
  if (!token || cancelled()) throw Error("Sign in to view delivery messages.");
  const client = createApiClient({
    mobileClient: true,
    getAuthToken: async () => token,
  });
  return deliveryConversations(
    "customer",
    async (path, body) => {
      const csrf = body ? await getSessionCsrfToken() : null;
      if (cancelled() || (await getSessionToken()) !== token)
        throw Object.assign(Error("Session changed"), { status: 401 });
      if (body && !csrf)
        throw Object.assign(Error("Refresh your session"), { status: 419 });
      const url = "/api/v1" + path;
      const result = body
        ? await client.post<{ data: unknown }>(url, body, {
            headers: { "X-CSRF-Token": csrf! },
          })
        : await client.get<{ data: unknown }>(url);
      if ((await getSessionToken()) !== token)
        throw Object.assign(Error("Session changed"), { status: 401 });
      return result.data;
    },
    () => uuid.v4(),
    cancelled,
    subscribeRefresh,
    (listener) => {
      const sub = AppState.addEventListener("change", (state: string) =>
        listener(state === "active"),
      );
      listener(AppState.currentState === "active");
      return () => sub.remove();
    },
  );
}
