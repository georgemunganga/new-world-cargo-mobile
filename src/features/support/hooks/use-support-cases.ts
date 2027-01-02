import { useQueryClient } from "@tanstack/react-query";
import { customerQueries } from "@/src/features/data/customer-queries";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { repositories } from "@/src/infrastructure/repositories";
import { useRef, useState } from "react";
import type { CreateSupportCaseInput, SupportCase } from "@/src/domain/support";
import { customerSafeMessageFor } from "@/src/infrastructure/api/errors";
export function useSupportCases() {
  const client = useQueryClient();
  const query = useCustomerQuery(customerQueries.support);
  const [submitting, setSubmitting] = useState(false),
    [error, setError] = useState("");
  const sending = useRef(false);
  const createCase = async (input: CreateSupportCaseInput) => {
    if (sending.current) return null;
    sending.current = true;
    setSubmitting(true);
    setError("");
    try {
      const created = await repositories.support.createCase(input);
      await client.cancelQueries({
        queryKey: customerQueries.support.queryKey,
      });
      client.setQueryData<SupportCase[]>(
        customerQueries.support.queryKey,
        (current) => [
          created,
          ...(current ?? []).filter((x) => x.id !== created.id),
        ],
      );
      return created;
    } catch (e) {
      setError(customerSafeMessageFor(e));
      return null;
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  };
  return {
    ...query,
    cases: query.data ?? [],
    status: submitting ? ("submitting" as const) : query.status,
    errorMessage: error || query.errorMessage,
    createCase,
    queryError: query.errorMessage,
    submitError: error,
    clearSubmitError: () => setError(""),
  };
}
