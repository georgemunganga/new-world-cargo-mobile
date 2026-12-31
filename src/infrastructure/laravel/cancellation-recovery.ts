import { MobileApiError } from "@/src/infrastructure/api/errors";

const pending = new Set<string>();

// Never share promises between sessions. Block duplicate taps until both
// the original request and any read-only reconciliation have finished.
export async function cancelOnce<T>(
  resource: string,
  write: () => Promise<T>,
  read?: () => Promise<T>,
): Promise<T> {
  if (pending.has(resource)) throw Error("Cancellation already in progress.");
  pending.add(resource);
  try {
    return await write();
  } catch (error) {
    if (!(error instanceof MobileApiError)) throw error;
    const status = error.options.status;
    const uncertain =
      status != null
        ? status >= 500 && status < 600
        : error.code === "TIMEOUT" || error.code === "NETWORK_UNAVAILABLE";
    if (!uncertain) throw error;
    if (!read)
      throw Error(
        "Pickup cancellation unconfirmed. Check with your branch before retrying.",
      );
    // The caller checks identity, status and the exact next revision.
    return await read();
  } finally {
    pending.delete(resource);
  }
}
