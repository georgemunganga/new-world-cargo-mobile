import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import { customerSafeMessageFor, MobileApiError } from "@/src/infrastructure/api/errors";
import type { BookingService, BookingSubmissionResult } from "@/src/domain/booking";
import { repositories } from "@/src/infrastructure/repositories";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";
import { analytics } from "@/src/infrastructure/observability/analytics";
import { errorReporter } from "@/src/infrastructure/observability/error-reporter";

export function useSubmitBooking() {
  const client = useQueryClient();
  const {customer} = useCustomerAuth();
  const {sourceFor}=useBookingDraft();
  const accountId=customer?.id==null ? undefined:String(customer.id);
  const current=useRef(accountId);
  const mounted=useRef(false);
  current.current=accountId;
  useLayoutEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const isActive=()=>mounted.current && !!accountId && current.current===accountId;
  const inFlight = useRef(false);
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [result, setResult] = useState<BookingSubmissionResult | null>(null);

  const submit = async (service: BookingService, draft: unknown, onQuoteRequired?: () => void) => {
    if (inFlight.current || !isActive()) return null;
    inFlight.current = true;
    setStatus("submitting");
    setErrorMessage("");
    try {
      const nextResult = await repositories.bookings.submitBooking({ service, draft, customerId:accountId,sourceDraft:sourceFor(service),isActive });
      if(!isActive()) return null;
      void client.invalidateQueries({queryKey:["customer-dashboard",customer?.id]});
      void client.invalidateQueries({queryKey:["bookings"]});
      void client.invalidateQueries({queryKey:["shipments"]});
      void client.invalidateQueries({queryKey:["invoices"]});
      setResult(nextResult);
      setStatus("success");
      analytics.track("booking_submitted", { service, reference: nextResult.reference });
      return nextResult;
    } catch (error) {
      if(!isActive()) return null;
      if (error instanceof MobileApiError && error.code === "QUOTE_REQUIRED") onQuoteRequired?.();
      errorReporter.capture(error, { workflow: "booking_submission", service });
      const message = customerSafeMessageFor(error);
      setErrorMessage(message);
      setStatus("error");
      return null;
    } finally {
      inFlight.current = false;
    }
  };

  return { status, errorMessage, result, submit };
}
