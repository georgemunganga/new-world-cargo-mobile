import { localHandoff } from "@/src/domain/booking/local-handoff";
import { newBookingEntry } from "../new-booking-entry";
import { useNavigation } from "expo-router";
import { useLayoutEffect, useRef } from "react";
import { router, type Href } from "expo-router";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";
import { useAppToast } from "@/src/shared/ui/app-toast";
import { repositories } from "@/src/infrastructure/repositories";
import type { BookingService } from "@/src/domain/booking";

export const bookingRoute = (svc: BookingService) =>
  ("/" + (svc === "local" ? "local-delivery" : svc) + "/route") as Href;

/** New service entry never silently forks an unresolved submission or edits a saved draft. */
export function useStartBooking() {
  const navigation = useNavigation();
  const { customer } = useCustomerAuth(),
    draft = useBookingDraft(),
    toast = useAppToast();
  const accountId = customer?.id == null ? undefined : String(customer.id);
  const current = useRef(accountId);
  current.current = accountId;
  const mounted = useRef(false),
    busy = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const active = () =>
    mounted.current &&
    navigation.isFocused() &&
    !!accountId &&
    current.current === accountId;
  return async (service: BookingService, switchFromIntercity = false) => {
    const transfer =
      switchFromIntercity && service === "local"
        ? localHandoff(draft.intercityDraft)
        : undefined;
    if (switchFromIntercity && !transfer) return;
    if (busy.current || !active()) return;
    busy.current = true;
    try {
      const entry = await newBookingEntry(
        repositories.bookings,
        accountId!,
        service,
        active,
      );
      if (!active() || entry === "stop") return;
      if (entry === "recover") {
        router.push({
          pathname: "/bookings/drafts",
          params: { recover: service },
        } as Href);
        return;
      }
      if (entry === "confirmed")
        toast.info("Your previous booking is in Shipments.");
      // Only an explicit resume may reuse input. Editing inside a booking
      // stays on its own navigation stack and never calls this entry point.
      if (service === "local") draft.resetLocalDraft();
      else if (service === "import") draft.resetImportDraft();
      else if (service === "intercity") draft.resetIntercityDraft();
      else draft.resetCustomDraft();
      if (transfer) {
        draft.updateLocalDraft(transfer);
        router.replace(bookingRoute("local"));
      } else router.push(bookingRoute(service));
    } catch {
      if (active())
        toast.error(
          "Could not check your previous booking. Reconnect and try again.",
        );
    } finally {
      busy.current = false;
    }
  };
}
