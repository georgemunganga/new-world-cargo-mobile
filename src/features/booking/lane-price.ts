import type { BookingQuote } from "@/src/domain/cargo";
import { localEstimateLabel } from "./local-estimate";

export function lanePrice(
  quote: BookingQuote | undefined,
  international: boolean,
) {
  const pending =
    quote?.breakdown?.pricingStatus === "pending_operations_pricing";
  const amount =
    quote?.source === "server" && (!international || quote.currency === "USD")
      ? pending
        ? localEstimateLabel(quote)
        : quote.total > 0
          ? quote.formattedTotal
          : undefined
      : undefined;
  return {
    amount,
    title:
      amount ?? (international ? "Request a USD quote" : "Price unavailable"),
    note: amount
      ? international
        ? "Rates vary by origin and shipping date. Estimates may change before payment."
        : "The estimate may change before payment."
      : "We will confirm the price before payment.",
  };
}
