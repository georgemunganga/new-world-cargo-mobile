import { bookingIssues } from "./booking-validation";
import type { BookingDraftSummary, BookingService } from "@/src/domain/booking";
import type { LocalDeliveryDraft, ImportBookingDraft, IntercityBookingDraft, CustomRequestDraft } from "@/src/domain/cargo";

type Draft = LocalDeliveryDraft | ImportBookingDraft | IntercityBookingDraft | CustomRequestDraft;
const records = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown) => typeof value === "string";
const filled = (value: unknown) => typeof value === "string" && value.trim().length > 0;
const number = (value: unknown) => typeof value === "number" && Number.isFinite(value);
const positiveInteger = (value: unknown) => number(value) && Number.isInteger(value) && Number(value) > 0;
const nonNegative = (value: unknown) => number(value) && Number(value) >= 0;
const coordinate = (value: unknown, max: number) => number(value) && Math.abs(Number(value)) <= max;
const optional = <T>(value: unknown, test: (value: unknown) => T) => value === undefined || Boolean(test(value));
const oneOf = (...values: string[]) => (value: unknown) => typeof value === "string" && values.includes(value);

const address = (v: unknown) => records(v) &&
  ["city", "area", "detail"].every(key => text(v[key])) &&
  ["cityDistrict", "label", "branchId"].every(key => optional(v[key], text)) &&
  optional(v.latitude, p => coordinate(p, 90)) && optional(v.longitude, p => coordinate(p, 180)) &&
  ((v.latitude === undefined) === (v.longitude === undefined));
const contact = (v: unknown) => records(v) && text(v.name) && text(v.phone);
const supplier = (v: unknown) => contact(v) && records(v) &&
  ["company","email","notes"].every(key => optional(v[key], text));
const cargo = (v: unknown) => records(v) && filled(v.id) && text(v.name) &&
  (positiveInteger(v.quantity) || v.quantity === 0) && optional(v.lengthCm, nonNegative) && optional(v.widthCm, nonNegative) && optional(v.heightCm, nonNegative) && optional(v.weight, nonNegative) && optional(v.amount, nonNegative);
const attachment = (v: unknown) => records(v) && filled(v.id) && filled(v.name) &&
  oneOf("photo","supporting_document")(v.kind) && optional(v.type, text) &&
  optional(v.uri, text) && optional(v.size, nonNegative) && optional(v.fileId, filled);

const fields: Record<string, (value: unknown) => unknown> = {
  pickup: address, destination: address, destinationAddress: address, originAddress: address,
  sender: contact, receiver: contact, consignee: contact, contact, supplier,
  stops: v => Array.isArray(v) && v.every(address),
  cargoItems: v => Array.isArray(v) && v.every(cargo),
  cargoPhotos: v => Array.isArray(v) && v.every(attachment),
  supportingDocument: attachment,
  quantity: v => positiveInteger(v) || v === 0,
  handling: oneOf("standard","fragile"),
  vehicle: oneOf("scooter","small_van","cargo_van"),
  onwardVehicle: oneOf("scooter","small_van","cargo_van"),
  packageType: oneOf("standard","container"),
  method: oneOf("air","sea"),
  fulfilment: oneOf("collection","door_delivery"),
  onwardDelivery: oneOf("collection","local","intercity"),
  schedule: oneOf("as_soon_as_possible","later_today","scheduled","next_available"),
  step: oneOf("route","parcel","contacts","schedule","review"),
};
for (const key of ["parcelCategory","parcelDescription","cargoCategory","cargoDescription","deliveryInstructions","scheduledAt",
  "originCountry","originCity","originBranchId","destinationCity","destinationBranchId","receivingHubCity","receivingHubBranchId",
  "requestType","requestDetail"]) fields[key] = text;
for (const key of ["originLatitude","destinationLatitude","receivingHubLatitude"]) fields[key] = v => coordinate(v,90);
for (const key of ["originLongitude","destinationLongitude","receivingHubLongitude"]) fields[key] = v => coordinate(v,180);

export function isBookingService(value: unknown): value is BookingService {
  return value === "local" || value === "import" || value === "intercity" || value === "custom";
}
export function bookingResumeRoute(service: BookingService, draft: Record<string, unknown>) {
  const issues = bookingIssues(service, draft);
  const has = (section: string) => issues.some(issue => issue.section === section);
  if (service === "local") {
    if (has("route") || draft.schedule === undefined) return "/local-delivery/route";
    if (has("cargo")) return "/local-delivery/parcel";
    if (has("contacts")) return "/local-delivery/contacts";
    return "/local-delivery/review";
  }
  if (service === "import") {
    if (has("route")) return "/import/route";
    if (has("cargo")) return "/import/cargo";
    if (has("contacts")) return "/import/consignee";
    return "/import/review";
  }
  if (service === "intercity") {
    if (has("route")) return "/intercity/route";
    if (has("cargo")) return "/intercity/cargo";
    if (has("contacts")) return "/intercity/contacts";
    if (has("fulfilment")) return "/intercity/fulfilment";
    return "/intercity/review";
  }
  if (has("route")) return "/custom/route";
  if (has("cargo") || has("contacts")) return "/custom/details";
  return "/custom/review";
}

/** A summary alone is not a booking. Never invent data or load a persisted native file URI. */
export function restoreBookingDraft(summary: BookingDraftSummary): {draft: Draft; href: string; reattach: boolean} | null {
  const payload = summary.payload;
  if (!isBookingService(summary.service) || !records(payload) ||
      payload.service !== summary.service || (payload.version !== undefined && payload.version !== 1) ||
      !records(payload.draft) || payload.draft.service !== summary.service) return null;
  const raw = payload.draft;
  const next: Record<string, unknown> = {service: summary.service};
  let reattach = false;
  for (const [key, validate] of Object.entries(fields)) {
    if (raw[key] === undefined || raw[key] === null) continue;
    // Laravel's TrimStrings/ConvertEmptyStringsToNull middleware turns an
    // explicitly blank form field into null. Restore it as blank, not invented data.
    let value=raw[key];
    if (records(value) && ["pickup","destination","originAddress","destinationAddress","sender","receiver","consignee","contact","supplier"].includes(key)) {
      value=Object.fromEntries(Object.entries(value).filter(([,v])=>v!==null));
      const record=value as Record<string,unknown>;
      const required=["pickup","destination","originAddress","destinationAddress"].includes(key) ? ["city","area","detail"] : ["name","phone"];
      for(const name of required) if((raw[key] as Record<string,unknown>)[name]===null) record[name]="";
    }
    if(key==="cargoItems" && Array.isArray(value)) value=value.map(row=>records(row)
      ? {...Object.fromEntries(Object.entries(row).filter(([,v])=>v!==null)),...(row.name===null?{name:""}:{})}:row);
    if (!validate(value)) return null;
    // Local file URIs are device-specific and must never be used from a remote payload.
    if (key === "cargoPhotos" || key === "supportingDocument") {
      const files = (key === "cargoPhotos" ? value : [value]) as Record<string, unknown>[];
      const safe = files.filter(file => filled(file.fileId) && String(file.id).startsWith("uploaded-"))
        .map(file => ({id:file.id, name:file.name, kind:file.kind, fileId:file.fileId,
          ...(file.type === undefined ? {} : {type:file.type}),
          ...(file.size === undefined ? {} : {size:file.size})}));
      if (safe.length !== files.length) reattach = true;
      if (key === "cargoPhotos") next[key] = safe;
      else if (safe.length) next[key] = safe[0];
      continue;
    }
    next[key] = value;
  }
  // Quote must be re-fetched and reviewed after restoring; never trust a cached price.
  const href = bookingResumeRoute(summary.service, next);
  if (summary.service === "local") next.step = href.split("/").at(-1);
  return {draft: next as unknown as Draft, href, reattach};
}
