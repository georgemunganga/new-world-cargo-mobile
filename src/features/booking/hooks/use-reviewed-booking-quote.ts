import { useEffect, useRef, useState } from "react";
import {
  bookingQuoteRequestFromDraft,
  estimateBookingQuote,
  requireReviewedQuote,
} from "@/src/infrastructure/laravel/booking-pricing";
import { customerSafeMessageFor } from "@/src/infrastructure/api/errors";
import type { BookingService } from "@/src/domain/booking";
import type { BookingQuote } from "@/src/domain/cargo";

export function useReviewedBookingQuote(
  service: BookingService,
  draft: { quote?: BookingQuote },
  update: (patch: { quote?: BookingQuote }) => void,
  enabled = true,
) {
  const requestKey = enabled
    ? JSON.stringify(bookingQuoteRequestFromDraft(service, draft))
    : "";
  const latest = useRef({ draft, update });
  latest.current = { draft, update };
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({
    key: "",
    version: -1,
    loading: true,
    error: "",
  });

  useEffect(() => {
    let active = true;
    if (!enabled) {
      setState({ key: requestKey, version, loading: false, error: "" });
      return;
    }
    setState({ key: requestKey, version, loading: true, error: "" });
    let expiry: ReturnType<typeof setTimeout> | undefined;
    void estimateBookingQuote(service, latest.current.draft)
      .then((quote) => {
        if (!active) return;
        requireReviewedQuote(service, { ...latest.current.draft, quote });
        latest.current.update({ quote: quote! });
        if (
          (service === "import" || service === "intercity") &&
          quote?.expiresAt
        ) {
          const remaining = Date.parse(quote.expiresAt) - Date.now();
          if (remaining < 2147483647)
            expiry = setTimeout(
              () => {
                if (active)
                  setState({
                    key: requestKey,
                    version,
                    loading: false,
                    error:
                      "Estimate expired. Refresh to check the latest rate.",
                  });
              },
              Math.max(0, remaining),
            );
        }
        setState({ key: requestKey, version, loading: false, error: "" });
      })
      .catch((error) => {
        if (active)
          setState({
            key: requestKey,
            version,
            loading: false,
            error: customerSafeMessageFor(error),
          });
      });
    return () => {
      active = false;
      clearTimeout(expiry);
    };
  }, [service, requestKey, version, enabled]);

  const loading =
    enabled &&
    (state.loading || state.key !== requestKey || state.version !== version);
  const refresh = () => setVersion((value) => value + 1);
  const confirmable = () => {
    if (!enabled || loading) return false;
    try {
      if (state.error) throw new Error(state.error);
      requireReviewedQuote(service, latest.current.draft);
      return true;
    } catch {
      refresh();
      return false;
    }
  };
  return { loading, error: enabled ? state.error : "", refresh, confirmable };
}
