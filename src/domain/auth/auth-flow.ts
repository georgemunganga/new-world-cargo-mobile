export function canonicalAccountPhone(value: string) {
  const input = value.trim();
  if (!/^(?:\+|00)?[0-9().\s-]+$/.test(input)) return null;
  const digits = input.replace(/\D/g, "");
  let international;
  if (/^0[679]\d{8}$/.test(digits) && !input.startsWith("+")) international = "260" + digits.slice(1);
  else if (/^260[679]\d{8}$/.test(digits)) international = digits;
  else if (input.startsWith("+")) international = digits;
  else if (input.startsWith("00")) international = digits.slice(2);
  else return null;
  if (!/^[1-9]\d{7,14}$/.test(international)) return null;
  if (international.startsWith("260") && !/^260[679]\d{8}$/.test(international)) return null;
  return "+" + international;
}

export function normaliseZambianPhone(value: string) {
  const phone = canonicalAccountPhone(value);
  if (!phone?.startsWith("+260")) throw new Error("Enter a valid Zambian phone number.");
  return phone;
}

export function isValidPhoneInput(value: string) {
  return Boolean(canonicalAccountPhone(value)?.startsWith("+260"));
}

export function accountMobile(value: string) {
  return canonicalAccountPhone(value) ?? value.trim();
}

// Booking contacts may give a national number without identifying a country.
// Keep these digits intact. Login and payment identifiers stay on their own rules.
export function bookingPhone(value: string, zambiaOnly = false) {
  const input = value.trim();
  const canonical = canonicalAccountPhone(input);
  if (canonical) return !zambiaOnly || canonical.startsWith("+260") ? canonical : null;
  if (zambiaOnly || !/^[0-9().\s-]+$/.test(input)) return null;
  const digits = input.replace(/\D/g, "");
  return /^(?!00)\d{10}$/.test(digits) ? digits : null;
}

export function validSupplierPhone(value: string) {
  return !value.trim() || Boolean(bookingPhone(value));
}

/** Registration: canonical international phone, not restricted by the payment provider. */
export function isValidInternationalMobile(value: string) {
  return Boolean(value.startsWith("+") && canonicalAccountPhone(value) === value);
}

/** Lipila mobile-money collection requires a Zambian 7/9-prefix subscriber number. */
export function isValidMobileMoneyPhone(value: string) {
  return /^\+260[79]\d{8}$/.test(value);
}

export function isValidEmailInput(value: string) {
  const input = value.trim();
  if (input.length > 254) return false;
  const [local, domain, extra] = input.split("@");
  if (!local || !domain || extra !== undefined || local.length > 64)
    return false;
  const labels = domain.split(".");
  return (
    /^[^\s@.]+(?:\.[^\s@.]+)*$/.test(local) &&
    labels.length > 1 &&
    /^[a-z]{2,63}$/i.test(labels[labels.length - 1]) &&
    labels.every((label) =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label),
    )
  );
}

export function identifierError(value: string) {
  const input = value.trim();
  if (!input) return "Enter your email or phone number.";
  return isValidEmailInput(input) || canonicalAccountPhone(input)
    ? "" : "Enter a valid email or phone number (e.g. 0971234567 or +260971234567).";
}

export function isValidAuthIdentifier(value: string) {
  return !identifierError(value);
}

export function normaliseAuthIdentifier(value: string) {
  if (isValidEmailInput(value)) return value.trim().toLowerCase();
  const phone = canonicalAccountPhone(value);
  if (!phone) throw new Error(identifierError(value));
  return phone;
}

export function isValidFrontendOtp(value: string) {
  return /^\d{6}$/.test(value.replace(/\s/g, ""));
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}
