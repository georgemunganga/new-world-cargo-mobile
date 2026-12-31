import type { MobileMoneyDetails, SavedPaymentMethod } from "./billing";
import { isValidMobileMoneyPhone } from "./auth/auth-flow";

export function savedPayer(method?: SavedPaymentMethod): MobileMoneyDetails {
  const { phone, provider } = method ?? {};
  if (
    method?.method === "mobile" &&
    typeof phone === "string" &&
    isValidMobileMoneyPhone(phone) &&
    (provider === "MTN" || provider === "Airtel" || provider === "Zamtel")
  ) {
    return { phone, provider };
  }
  // Incomplete legacy records must replace any existing payer with an empty form.
  return { phone: "", provider: "MTN" };
}
