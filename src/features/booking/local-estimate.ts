import type { BookingQuote } from "@/src/domain/cargo";

// A manual quote's estimate is display-only. Never use it to calculate a payable total.
export function localEstimateLabel(
  quote: Pick<BookingQuote, "source" | "total" | "currency" | "breakdown">,
) {
  const value = quote.breakdown?.estimatedTotal;
  if (
    quote.source !== "server" ||
    quote.total !== 0 ||
    quote.breakdown?.pricingStatus !== "pending_operations_pricing" ||
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value <= 0 ||
    !["USD", "ZMW"].includes(quote.currency)
  )
    return;
  return (
    "Est. " +
    (quote.currency === "ZMW" ? "K" : quote.currency) +
    " " +
    value.toFixed(2)
  );
}
