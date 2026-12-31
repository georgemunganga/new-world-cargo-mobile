import { Platform } from "react-native";
import type { PaymentMarkerStore } from "@/src/infrastructure/laravel/invoice-payment-recovery";

// An opaque, per-account/per-API invoice marker. It intentionally survives
// logout: the next authenticated session for that same account can reconcile it.
export const invoicePaymentStore: PaymentMarkerStore = {
  async getItemAsync(key) {
    if (Platform.OS === "web") return window.localStorage.getItem(key);
    return (await import("expo-secure-store")).getItemAsync(key);
  },
  async setItemAsync(key, value) {
    if (Platform.OS === "web") { window.localStorage.setItem(key, value); return; }
    await (await import("expo-secure-store")).setItemAsync(key, value);
  },
  async deleteItemAsync(key) {
    if (Platform.OS === "web") { window.localStorage.removeItem(key); return; }
    await (await import("expo-secure-store")).deleteItemAsync(key);
  },
  async exclusive(key, task) {
    if (Platform.OS !== "web") return task();
    // Do not risk overwriting another same-origin browser tab's pending key.
    if (typeof navigator === "undefined" || !navigator.locks)
      throw Error("Payment recovery is unavailable in this browser. Use the mobile app.");
    return navigator.locks.request(key, task);
  },
};
