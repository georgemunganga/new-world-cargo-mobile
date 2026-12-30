import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiClient } from "@/src/infrastructure/api/client";
import { MobileApiError } from "@/src/infrastructure/api/errors";
import type { PortalShipment } from "./portal-shipment-contract";

const submitting = new Set<string>();
const drafts = "/api/v1/shipment-drafts";
type Draft = { id: string | number; status?: string; payload?: unknown };

function canonical(value: unknown): string {
  return JSON.stringify(value, (_, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map((key) => [key, item[key]]),
        )
      : item,
  );
}

// Persist only a server ID. Never cache addresses or signed quote contents here.
export async function submitLocal(payload: unknown, customerId?: string) {
  const key = customerId
    ? "nwc.local.pending." + encodeURIComponent(customerId)
    : "";
  if (submitting.has(key)) throw Error("Already sending this request.");
  submitting.add(key);
  try {
    let id = key && (await AsyncStorage.getItem(key));
    if (id) {
      let existing: Draft;
      try {
        existing = (
          await apiClient.get<{ data: Draft }>(
            drafts + "/" + encodeURIComponent(id),
          )
        ).data;
      } catch (error) {
        if (error instanceof MobileApiError && error.options.status === 404) {
          await AsyncStorage.removeItem(key);
          throw Error(
            "Check your booking requests before sending again. The original draft is no longer available.",
          );
        }
        throw error;
      }
      if (
        String(existing.id) !== id ||
        !["draft", "quoted"].includes(existing.status ?? "")
      ) {
        await AsyncStorage.removeItem(key);
        throw Error(
          "This request may already have been received. Check your bookings before starting another.",
        );
      }
      if (canonical(existing.payload) !== canonical(payload)) {
        // The reviewed details changed. Never submit a different server draft by mistake.
        await AsyncStorage.removeItem(key);
        id = null;
      }
    }
    if (!id) {
      const created = await apiClient.post<{ data: Draft }>(drafts, {
        payload,
      });
      if (!created.data?.id) throw Error("Could not verify the booking draft.");
      id = String(created.data.id);
      if (key) await AsyncStorage.setItem(key, id);
    }
    const result = await apiClient.post<{ data: PortalShipment }>(
      drafts + "/" + encodeURIComponent(id) + "/submit",
      {},
    );
    if (!result.data?.id)
      throw Error("Check your booking requests before retrying.");
    if (key) await AsyncStorage.removeItem(key).catch(() => {});
    return result;
  } finally {
    submitting.delete(key);
  }
}
