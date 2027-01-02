export type AddressBookKind = "places" | "recipients";

export type AddressBookItem = {
  id: string;
  label: string;
  detail: string;
  phone?: string;
  address?: string;
  city?: string;
  area?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
};

// Legacy data can be either "city \u00b7 phone" or "phone \u00b7 address".
export function recipientFields(
  item: Pick<AddressBookItem, "phone" | "address" | "detail">,
) {
  const parts = (item.detail ?? "")
    .split("\u00b7")
    .map((part) => part.trim())
    .filter(Boolean);
  const phone =
    item.phone?.trim() ??
    parts.find(
      (part) =>
        /^\+?[\d\s().-]+$/.test(part) &&
        /^\d{8,15}$/.test(part.replace(/\D/g, "")),
    ) ??
    "";
  const address =
    item.address?.trim() ??
    parts.filter((part) => part !== phone).join(" \u00b7 ");
  return { phone, address: address === phone ? "" : address };
}
