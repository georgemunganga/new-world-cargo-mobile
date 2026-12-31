import { customerSafeMessageFor } from "@/lib/api/errors";
import type { Pickup } from "@/lib/domain/pickup";

export type PickupActionOutcome =
  | { succeeded: true; pickup: Pickup }
  | { succeeded: false; pickup: null; errorMessage: string };

const missingPickupMessage = "We couldn't update this pickup. Please try again.";

export async function performPickupAction(
  action: () => Promise<Pickup | null>,
): Promise<PickupActionOutcome> {
  try {
    const pickup = await action();
    return pickup
      ? { succeeded: true, pickup }
      : { succeeded: false, pickup: null, errorMessage: missingPickupMessage };
  } catch (error) {
    return {
      succeeded: false,
      pickup: null,
      errorMessage: customerSafeMessageFor(error),
    };
  }
}
