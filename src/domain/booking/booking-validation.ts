import {customInstructions} from "./custom-route";
import type { BookingService } from "@/src/domain/booking";
import type { Address } from "@/src/domain/cargo";
import { bookingPhone, isValidEmailInput, validSupplierPhone } from "@/src/domain/auth/auth-flow";
import { validLocalRoute } from "@/src/domain/navigation/local-city";
import { isPickupTimeValid } from "./pickup-schedule";

export const MAX_CARGO_ITEMS = 100;
export const MAX_CARGO_QUANTITY = 100000;
export const MAX_CARGO_WEIGHT = 100000;
export const MAX_DECLARED_VALUE = 999999999999;
type RecordValue = Record<string, unknown>;
type Section = "route" | "cargo" | "contacts" | "fulfilment" | "schedule";
export type BookingIssue = { section: Section; field: string; message: string };

export const objectValue = (v: unknown): RecordValue =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? v as RecordValue : {};
export const nonblank = (v: unknown, max = 255): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;
const optionalText = (v: unknown, max: number) =>
  v === undefined || (typeof v === "string" && v.trim().length <= max);
const choice = (v: unknown, ...choices: string[]) => typeof v === "string" && choices.includes(v);
const numeric = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
export const validCargoQuantity = (v: unknown): v is number =>
  numeric(v, 1, MAX_CARGO_QUANTITY) && Number.isInteger(v);
export function parseCargoQuantity(value: string): number {
  // A cleared/invalid field stays incomplete; it never becomes one item.
  return /^\d+$/.test(value) && validCargoQuantity(Number(value)) ? Number(value) : 0;
}
export function cargoVolume(items:readonly {lengthCm?:number;widthCm?:number;heightCm?:number;quantity:number}[]){
 if(!items.length||!items.every(i=>i.lengthCm&&i.widthCm&&i.heightCm&&validCargoQuantity(i.quantity)))return undefined;
 return items.reduce((sum,i)=>sum+i.lengthCm!*i.widthCm!*i.heightCm!*i.quantity,0)/1000000;
}
export function cargoIssues(items: unknown): BookingIssue[] {
  const issue = (field: string, message: string): BookingIssue => ({section:"cargo",field,message});
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_CARGO_ITEMS)
    return [issue("cargoItems", "Add between 1 and 100 cargo items.")];
  const errors: BookingIssue[] = [];
  let weight = 0, value = 0, measured=0, weighed=0;
  const ids = new Set<string>();
  items.forEach((item, i) => {
    const row = objectValue(item);
    const field = "cargoItems." + i;
    if (!nonblank(row.id) || ids.has(row.id.trim())) errors.push(issue(field, "Re-add this cargo item."));
    else ids.add(row.id.trim());
    if (!nonblank(row.name)) errors.push(issue(field + ".name", "Enter a cargo description (up to 255 characters)."));
    if (!validCargoQuantity(row.quantity)) errors.push(issue(field + ".quantity", "Enter a whole quantity from 1 to 100,000."));
    const dims=[row.lengthCm,row.widthCm,row.heightCm];
    if(dims.some(v=>v!==undefined)){
      measured++;
      if(!dims.every(v=>numeric(v,0.001,100000)))errors.push(issue(field+".size","Enter all three dimensions in cm or clear them."));
    }
    if(row.weight!==undefined)weighed++;
    if (row.weight !== undefined && !numeric(row.weight, 0, MAX_CARGO_WEIGHT)) errors.push(issue(field + ".weight", "Enter a valid non-negative weight."));
    if (row.amount !== undefined && !numeric(row.amount, 0, MAX_DECLARED_VALUE)) errors.push(issue(field + ".amount", "Enter a valid non-negative declared value."));
    if (validCargoQuantity(row.quantity)) {
      if (numeric(row.weight, 0, MAX_CARGO_WEIGHT)) weight += row.quantity * row.weight;
      if (numeric(row.amount, 0, MAX_DECLARED_VALUE)) value += row.quantity * row.amount;
    }
  });
  if(measured && measured!==items.length) errors.push(issue("cargoItems","Add dimensions for each item or clear the sizes."));
  if(weighed && weighed!==items.length) errors.push(issue("cargoItems","Add weight for each item or clear the weights."));
  if(measured && errors.length===0 && (cargoVolume(items)??0)>10000)errors.push(issue("cargoItems","Total volume exceeds 10,000 m\u00b3."));
  if (weight > MAX_CARGO_WEIGHT) errors.push(issue("cargoItems", "Total cargo weight exceeds the supported limit."));
  if (value > MAX_DECLARED_VALUE) errors.push(issue("cargoItems", "Total declared value exceeds the supported limit."));
  return errors;
}
export function validBookingContact(value: unknown, zambia = true): boolean {
  const c = objectValue(value);
  const phone = typeof c.phone === "string" ? bookingPhone(c.phone, zambia) : null;
  return nonblank(c.name) && Boolean(phone);
}
export function optionalSupplierEmail(value: unknown): boolean {
  return value === undefined || (typeof value === "string" && (!value.trim() || isValidEmailInput(value)));
}
export function validOptionalSupplier(value: unknown): boolean {
  if (value === undefined) return true;
  const c = objectValue(value);
  return value !== null && typeof value === "object" && !Array.isArray(value) &&
    optionalText(c.name,255) && optionalText(c.company,255) && optionalText(c.notes,4000) &&
    (c.phone === undefined || (typeof c.phone === "string" && validSupplierPhone(c.phone))) &&
    optionalSupplierEmail(c.email);
}
const branchId = (v: unknown) => typeof v === "string" && /^[1-9]\d{0,19}$/.test(v);
const optionalBranch = (v: unknown) => v === undefined || branchId(v);
const validPin = (a: RecordValue) => numeric(a.latitude,-90,90) && numeric(a.longitude,-180,180);
const hasNoPin = (a: RecordValue) => a.latitude === undefined && a.longitude === undefined;
const optionalPin = (a: RecordValue) => hasNoPin(a) || validPin(a);
const zambiaPin = (a: RecordValue) => numeric(a.latitude,-18.1,-8.2) && numeric(a.longitude,21.9,33.7);
const distinctPins = (a: RecordValue,b: RecordValue) => a.latitude !== b.latitude || a.longitude !== b.longitude;

export function completeBookingAddress(value: unknown): value is Address {
  const a = objectValue(value);
  return nonblank(a.city,120) && nonblank(a.area,255) && nonblank(a.detail,600) &&
    [a.detail,a.area,a.city].join(", ").length <= 1000 &&
    optionalBranch(a.branchId) && optionalPin(a);
}
function lanePoint(d: RecordValue, side: "origin" | "destination"): RecordValue {
  const raw = d[side + "Address"];
  return raw !== undefined ? objectValue(raw) : {
    city: d[side + "City"], area: d[side + "City"], detail: d[side + "City"],
    branchId: d[side + "BranchId"], latitude: d[side + "Latitude"], longitude: d[side + "Longitude"],
  };
}
function lanePointConsistent(d: RecordValue, side: "origin" | "destination", point: RecordValue) {
  return nonblank(d[side + "City"],120) && point.city === d[side + "City"] &&
    point.branchId === d[side + "BranchId"] &&
    point.latitude === d[side + "Latitude"] && point.longitude === d[side + "Longitude"];
}

export function localIntercityStops(value: unknown) {
  const d=objectValue(value);
  const pickup=lanePoint(d,"origin"), destination=lanePoint(d,"destination");
  if(d.service==="intercity" && completeBookingAddress(pickup) && completeBookingAddress(destination) &&
    lanePointConsistent(d,"origin",pickup) && lanePointConsistent(d,"destination",destination) &&
    validLocalRoute(pickup,destination)) return {pickup,destination};
}

export function bookingRouteReady(service: BookingService, value: unknown): boolean {
  const d = objectValue(value);
  if (service === "local" || service === "custom") {
    const pickup = objectValue(d.pickup), destination = objectValue(d.destination);
    if (!completeBookingAddress(d.pickup) || !completeBookingAddress(d.destination)) return false;
    return service === "custom" || (validPin(pickup) && validPin(destination) &&
      validLocalRoute(d.pickup,d.destination));
  }
  const origin = lanePoint(d,"origin"), destination = lanePoint(d,"destination");
  if (!completeBookingAddress(origin) || !completeBookingAddress(destination) ||
      !lanePointConsistent(d,"origin",origin) || !lanePointConsistent(d,"destination",destination)) return false;
  if (service === "intercity") return (d.fulfilment==="collection"?branchId(destination.branchId):!destination.branchId) && zambiaPin(origin) && zambiaPin(destination) && distinctPins(origin,destination) && !validLocalRoute(origin,destination);
  return nonblank(d.originCountry,120) && !/^(zambia|zm|zmb)$/i.test(d.originCountry.trim()) &&
    branchId(origin.branchId) && choice(d.method,"air","sea") &&
    (branchId(destination.branchId) ? (hasNoPin(destination) || zambiaPin(destination)) : zambiaPin(destination)) &&
    origin.branchId !== destination.branchId;
}
export function bookingIssues(service: BookingService, value: unknown, now = Date.now()): BookingIssue[] {
  const d = objectValue(value);
  const errors: BookingIssue[] = [];
  const add = (section: Section, field: string, message: string) => errors.push({section,field,message});
  if (d.service !== service) add("route","service","Select the matching booking service.");
  if (!bookingRouteReady(service,d)) add("route","route", service === "import"
    ? "Select a valid origin office, Zambia destination and shipping method."
    : "Complete both pickup and destination locations.");
  if(service==="intercity" && localIntercityStops(d))
    errors[0]={section:"route",field:"route",message:"Both stops are in Greater Lusaka. Switch to Local Delivery or edit your route."};
  if(service==="intercity"&&d.destinationCity&&((d.fulfilment==="collection"&&!d.destinationBranchId)||(d.fulfilment==="door_delivery"&&d.destinationBranchId)))
    errors.unshift({section:"route",field:"destination",message:"Select an NWC branch for collection or a street address for door delivery."});
  errors.push(...cargoIssues(d.cargoItems));
  if (!optionalText(d.cargoDescription,4000) || !optionalText(d.requestDetail,4000))
    add("cargo","description","Shorten the cargo or request details.");
  if (service === "local" || service === "intercity") {
    const local = service === "local";
    const number = local ? "a valid Zambian phone number" : "a valid phone number";
    if (!validBookingContact(d.sender,local)) add("contacts","sender","Enter the sender's name and "+number+".");
    if (!validBookingContact(d.receiver,local)) add("contacts","receiver","Enter the receiver's name and "+number+".");
  } else if (service === "import") {
    if (!validBookingContact(d.consignee,false)) add("contacts","consignee","Enter the receiver's name and a valid phone number.");
    if (!validOptionalSupplier(d.supplier)) add("contacts","supplier","Check the optional supplier's phone, email and contact details.");
  } else if (service === "custom") {
    if (d.stops !== undefined) {
      if (!Array.isArray(d.stops) || !d.stops.every(completeBookingAddress)) add("route","stops","Check each stop.");
      else if (typeof d.requestDetail === "string" || d.requestDetail === undefined) {
        const notes = customInstructions({service:"custom",stops:d.stops,requestDetail:d.requestDetail});
        if ((notes?.length ?? 0)>4000) add("route","stops","Shorten the request or remove a stop.");
      }
    }
    if (!choice(d.requestType,"cargo","business","other")) add("cargo","requestType","Choose a request type.");
    if (!validBookingContact(d.contact,false)) add("contacts","contact","Enter a contact name and valid phone number.");
  }
  if (service === "local") {
    if (!choice(d.vehicle,"scooter","small_van","cargo_van")) add("route","vehicle","Select a delivery vehicle.");
    if (d.handling !== undefined && !choice(d.handling,"standard","fragile")) add("cargo","handling","Choose a valid handling option.");
    if (!choice(d.schedule,"as_soon_as_possible","later_today","scheduled") ||
        (d.schedule === "scheduled" && (typeof d.scheduledAt !== "string" || !isPickupTimeValid(d.scheduledAt,now))))
      add("schedule","schedule","Choose a valid pickup time.");
    if (!optionalText(d.deliveryInstructions,4000)) add("contacts","instructions","Shorten the delivery instructions.");
  }
  if (service === "intercity") {
    if (Array.isArray(d.cargoItems) && d.cargoItems.some(item=>!(Number(item?.weight)>0)))
      add("cargo","cargoItems","Choose a size or enter the packed weight for each item.");
    if (!choice(d.fulfilment,"collection","door_delivery")) add("fulfilment","fulfilment","Choose a collection option.");
    if (d.schedule !== undefined && d.schedule !== "next_available")
      add("fulfilment","schedule","Choose the available collection option.");
  }
  return errors;
}
