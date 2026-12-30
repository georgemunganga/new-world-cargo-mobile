export function normaliseZambianPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("260")) return `+${digits}`;
  if (digits.startsWith("0")) return `+260${digits.slice(1)}`;
  return `+260${digits}`;
}

export function isValidPhoneInput(value: string) {
  return /^(?:0|\+?260)(?!0{9}$)\d{9}$/.test(value.replace(/\s/g, ""));
}

export function accountMobile(value: string) {
  return /^0\d{9}$/.test(value) ? normaliseZambianPhone(value) : value;
}

export function validSupplierPhone(value: string) {
  return !value.trim() || /^\+[1-9]\d{6,14}$/.test(value.replace(/\s/g, ""));
}

/** Registration requires an explicit country code and exactly twelve digits. */
export function isValidInternationalMobile(value: string) {
  return /^\+[1-9]\d{11}$/.test(value);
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
  if (/^[0-9]+$/.test(input)) {
    return input.length === 10 ? "" : "Enter exactly 10 digits.";
  }
  if (!input.includes("@") && /^[+()0-9 .-]+$/.test(input)) {
    return "Use 10 digits without spaces, punctuation or a country code.";
  }
  return isValidEmailInput(input)
    ? ""
    : "Enter a valid email address or a 10-digit phone number.";
}

export function isValidAuthIdentifier(value: string) {
  return !identifierError(value);
}

export function normaliseAuthIdentifier(value: string) {
  return isValidEmailInput(value)
    ? value.trim().toLowerCase()
    : normaliseZambianPhone(value);
}

export function isValidFrontendOtp(value: string) {
  return /^\d{6}$/.test(value.replace(/\s/g, ""));
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}
