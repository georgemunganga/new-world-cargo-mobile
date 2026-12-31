import { useLayoutEffect, useRef, useState } from "react";
import { customerSafeMessageFor } from "@/src/infrastructure/api/errors";
import type { BookingService } from "@/src/domain/booking";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";
import { repositories } from "@/src/infrastructure/repositories";

/**
 * Persists an unfinished booking. Callers must only navigate away once this
 * resolves, so the customer is never told a draft was kept when it was not.
 */
export function useSaveBookingDraft() {
  const {customer}=useCustomerAuth();
  const {sourceFor,rememberSource}=useBookingDraft();
  const accountId=customer?.id==null ? undefined:String(customer.id);
  const current=useRef(accountId);current.current=accountId;
  const mounted=useRef(false),busy=useRef(false);
  useLayoutEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const isActive=()=>mounted.current && !!accountId && current.current===accountId;
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const save = async (service: BookingService, draft: unknown) => {
    if(busy.current || !isActive()) return false;
    busy.current=true;
    setStatus("saving");
    setErrorMessage("");
    try {
      const summary=await repositories.bookings.saveDraft({service,draft,customerId:accountId,sourceDraft:sourceFor(service),isActive});
      if(!isActive()) return false;
      rememberSource(service,summary);
      setStatus("idle");
      return true;
    } catch (error) {
      if(!isActive()) return false;
      setErrorMessage(customerSafeMessageFor(error));
      setStatus("error");
      return false;
    } finally {busy.current=false;}
  };

  return { status, errorMessage, save };
}
