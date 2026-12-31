import {Platform} from "react-native";
import type {BookingMarkerStore} from "@/src/infrastructure/laravel/booking-submission-recovery";

// Opaque request/draft/receipt IDs only; survive logout for the same account and host.
export const bookingSubmissionStore:BookingMarkerStore={
  async getItemAsync(key) {
    if(Platform.OS==="web") return window.localStorage.getItem(key);
    return (await import("expo-secure-store")).getItemAsync(key);
  },
  async setItemAsync(key,value) {
    if(Platform.OS==="web") {window.localStorage.setItem(key,value);return;}
    await (await import("expo-secure-store")).setItemAsync(key,value);
  },
  async deleteItemAsync(key) {
    if(Platform.OS==="web"){window.localStorage.removeItem(key);return;}
    await (await import("expo-secure-store")).deleteItemAsync(key);
  },
  async exclusive(key,work) {
    if(Platform.OS!=="web") return work();
    if(typeof navigator==="undefined" || !navigator.locks) throw Error("Booking recovery is unavailable in this browser. Use the mobile app.");
    return navigator.locks.request(key,work);
  },
};
