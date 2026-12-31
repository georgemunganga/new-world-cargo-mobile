import type { BookingService, BookingSubmissionResult, BookingDraftIdentity, BookingRecoveryStatus } from "@/src/domain/booking";
import { MobileApiError } from "@/src/infrastructure/api/errors";

type Response<T> = {data:T};
type Options = {headers:Record<string,string>};
type Api = {
  get<T>(path:string, options?:Options):Promise<T>;
  post<T>(path:string, body:unknown, options?:Options):Promise<T>;
  put<T>(path:string, body:unknown, options?:Options):Promise<T>;
};
export type BookingMarkerStore = {
  getItemAsync(key:string):Promise<string|null>;
  setItemAsync(key:string, value:string):Promise<void>;
  deleteItemAsync(key:string):Promise<void>;
  exclusive?<T>(key:string, work:()=>Promise<T>):Promise<T>;
};
type Marker = {
  version:1; service:BookingService; requestKey?:string;
  draft?:BookingDraftIdentity; receiptId?:string; deleted?:true;
};
type DraftState = {
  id:string; customerId:string; revision:number; status:string; service?:BookingService; submissionKey?:string|null;
  payload?: {service?:BookingService}|null; onlineBookingId?:string|null;
  booking?: unknown;
};
type ReadInput = {customerId:string;service:BookingService;isActive?:()=>boolean};
type SubmitInput = ReadInput & {sourceDraft?:BookingDraftIdentity; validate:()=>void;prepare:()=>Promise<unknown>};
const base="/api/v1/shipment-drafts";
const validId = (value:unknown):value is string => typeof value==="string" && /^[1-9]\d*$/.test(value);
const validUuid = (value:unknown):value is string => typeof value==="string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
const validRevision = (value:unknown):value is number => typeof value==="number" && Number.isSafeInteger(value) && value>0;
const validIdentity = (v:unknown):v is BookingDraftIdentity => {
  const d=v as BookingDraftIdentity;
  return !!d && validId(d.id) && validId(d.ownerClientId) && validRevision(d.revision);
};
const bookingId = (v:unknown):v is string => typeof v==="string" && /^booking-[1-9]\d*$/.test(v);
const services:BookingService[]=["local","intercity","import","custom"];
const locks=new Set<string>();
const unconfirmed=()=>new MobileApiError("BOOKING_UNCONFIRMED","This request is not confirmed yet. Check the original booking in Saved drafts before trying again.");
const changed=()=>new MobileApiError("CONFLICT","The original draft has changed. Open it in Saved drafts, review the details and try again.");

function canonical(value:unknown):string {
  return JSON.stringify(value,(_,v)=>typeof v==="string" ? v.trim()||null : v && typeof v==="object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
}
function resultFrom(value:unknown, service:BookingService, owner:string, draftId:string, expectedId?:string):BookingSubmissionResult {
  const b=value as Record<string,unknown>;
  if (!b || b.draftId!==draftId || !validId(b.bookingId) || b.id!==("booking-"+b.bookingId) ||
      (expectedId!==undefined && b.bookingId!==expectedId) || b.customerId!==owner || b.service!==service ||
      typeof b.reference!=="string" || !b.reference.trim() || !["pending","booking_confirmed","cancelled"].includes(String(b.status))) throw unconfirmed();
  return {id:b.id as string,reference:b.reference,service,status:"received",
    message:"Your shipment request has been received by Newworld Cargo."};
}

export function createBookingSubmissionRecovery(api:Api,store:BookingMarkerStore,scope:string,makeKey:()=>string,
  legacy?:{read(account:string):Promise<string|null>;clear(account:string):Promise<void>}) {
  const namespace=Array.from(scope,c=>c.charCodeAt(0).toString(16).padStart(4,"0")).join("");
  const active=(input:ReadInput)=>{
    if (!validId(input.customerId) || !services.includes(input.service) || !namespace || input.isActive?.()===false)
      throw new MobileApiError("UNAUTHENTICATED","Sign in again before checking your booking.");
  };
  const key=(input:ReadInput)=>"nwc.booking.v1."+namespace+"."+input.customerId+"."+input.service;
  const opts=(i:ReadInput,extra:Record<string,string>={}):Options=>({headers:{"X-NWC-Booking-Account":i.customerId,...extra}});
  async function load(k:string,service:BookingService):Promise<Marker|undefined>{
    const raw=await store.getItemAsync(k);
    if (raw===null) return;
    const m=JSON.parse(raw) as Marker;
    if (!m || m.version!==1 || m.service!==service || (!m.requestKey && !m.draft) ||
      (m.requestKey!==undefined && !validUuid(m.requestKey)) || (m.draft!==undefined && !validIdentity(m.draft)) ||
      (m.receiptId!==undefined && (!bookingId(m.receiptId) || !m.draft)) || (m.deleted!==undefined && (m.deleted!==true || !m.draft || !!m.receiptId)))
      throw unconfirmed();
    return m;
  }
  async function save(k:string,m:Marker){await store.setItemAsync(k,JSON.stringify(m));}
  async function run<T>(input:ReadInput, work:(k:string)=>Promise<T>):Promise<T>{
    active(input);const k=key(input);
    if (locks.has(k)) throw unconfirmed();
    locks.add(k);
    try {return await (store.exclusive ? store.exclusive(k,()=>work(k)) : work(k));}
    finally {locks.delete(k);}
  }
  function checkState(raw:unknown,input:ReadInput,m:Marker, keyLookup=false):DraftState {
    const d=raw as DraftState;
    if (!d || !validId(d.id) || !validId(d.customerId) || !validRevision(d.revision) ||
        !["draft","quoted","submitted","deleted"].includes(d.status) ||
        (d.service??d.payload?.service)!==input.service ||
        (m.draft && (d.id!==m.draft.id || d.customerId!==m.draft.ownerClientId)) ||
        (keyLookup && d.submissionKey!==m.requestKey) ||
        (d.status!=="submitted" && (d.onlineBookingId || d.booking)) ||
        (["draft","quoted"].includes(d.status) && (!d.payload || d.payload.service!==input.service))) throw unconfirmed();
    return d;
  }
  const identity=(d:DraftState):BookingDraftIdentity=>({id:d.id,ownerClientId:d.customerId,revision:d.revision});
  async function lookup(input:ReadInput,m:Marker):Promise<DraftState|null>{
    active(input);
    const path=m.requestKey ? base+"/requests/"+m.requestKey : base+"/"+m.draft!.id+"/submission";
    const response=await api.get<Response<DraftState|null>>(path,opts(input));
    active(input);
    // A 200/null response from the exact key endpoint also proves the upgraded backend exists.
    if (response?.data===null && !m.draft && m.requestKey) return null;
    return checkState(response?.data,input,m,!!m.requestKey);
  }
  async function receipt(k:string,m:Marker,input:ReadInput,d:DraftState):Promise<BookingSubmissionResult>{
    if (!validId(d.onlineBookingId)) throw unconfirmed();
    const result=resultFrom(d.booking,input.service,d.customerId,d.id,d.onlineBookingId);
    if(m.receiptId && m.receiptId!==result.id)throw unconfirmed();
    active(input);await save(k,{...m,draft:identity(d),receiptId:result.id});active(input);
    return result;
  }
  async function submit(input:SubmitInput):Promise<BookingSubmissionResult>{
    return run(input,async k=>{
      let m=await load(k,input.service);active(input);
      const old=input.service==="local" && legacy ? await legacy.read(input.customerId):null;active(input);
      if (!m && old) {
        // Older markers lacked a host scope. Never automatically submit them.
        // Only explicit resume of the exact owner-verified saved draft can adopt one.
        if (!validIdentity(input.sourceDraft) || input.sourceDraft.id!==old) throw new MobileApiError("BOOKING_UNCONFIRMED","An older local request may be unresolved. Check booking history or resume its exact saved draft first.");
      }
      if (!m) {
        input.validate();
        if (input.sourceDraft && !validIdentity(input.sourceDraft)) throw changed();
        const requestKey=input.sourceDraft ? undefined:makeKey();
        if (!input.sourceDraft && !validUuid(requestKey)) throw unconfirmed();
        m={version:1,service:input.service,...(requestKey?{requestKey}:{draft:input.sourceDraft})};
        await save(k,m);active(input);
        if(old && legacy){await legacy.clear(input.customerId);active(input);}
      }
      if (input.sourceDraft && (!validIdentity(input.sourceDraft) ||
        (m.draft && (m.draft.id!==input.sourceDraft.id || m.draft.ownerClientId!==input.sourceDraft.ownerClientId)))) throw changed();
      let d=await lookup(input,m);
      if(d?.status==="submitted") return receipt(k,m,input,d);
      if(d?.status==="deleted") throw new MobileApiError("BOOKING_UNCONFIRMED","The original draft was deleted. Check it in Saved drafts before starting another.");
      if(m.receiptId || m.deleted) throw unconfirmed();
      if(d) {
        const expected=m.draft?.revision ?? 1;
        // An explicit resume may adopt the newly reviewed revision, but a blind retry may not.
        if(d.revision!==expected && (!input.sourceDraft || input.sourceDraft.id!==d.id ||
            input.sourceDraft.ownerClientId!==d.customerId || input.sourceDraft.revision!==d.revision)) throw changed();
        if(input.sourceDraft && (input.sourceDraft.id!==d.id || input.sourceDraft.ownerClientId!==d.customerId)) throw changed();
        m={...m,draft:identity(d)};await save(k,m);active(input);
      } else if(input.sourceDraft) throw changed();

      input.validate();
      const payload=await input.prepare();active(input);
      if(!d) {
        const response=await api.post<Response<DraftState>>(base,{payload},opts(input,{"Idempotency-Key":m.requestKey!}));
        active(input);
        d=checkState(response?.data,input,m,true);
        if(d.status==="submitted") return receipt(k,m,input,d);
        if(d.status!=="draft" || d.revision!==1 || canonical(d.payload)!==canonical(payload)) throw changed();
      } else if(canonical(d.payload)!==canonical(payload)) {
        const previous=d;
        const response=await api.put<Response<DraftState>>(base+"/"+d.id,{payload},opts(input,{"If-Match":String(d.revision)}));
        active(input);
        d=checkState(response?.data,input,m);
        if(d.status!=="draft" && d.status!=="quoted") throw changed();
        if(d.revision!==previous.revision+1 || canonical(d.payload)!==canonical(payload)) throw changed();
      }
      m={...m,draft:identity(d)};
      // Never send submit before the exact server draft and revision are durable.
      await save(k,m);active(input);
      const response=await api.post<Response<unknown>>(base+"/"+d.id+"/submit",{},opts(input,{"If-Match":String(d.revision)}));
      active(input);
      const result=resultFrom(response?.data,input.service,d.customerId,d.id);
      await save(k,{...m,receiptId:result.id});active(input);
      return result;
    });
  }
  async function pending(customerId:string,isActive?:()=>boolean):Promise<BookingService[]>{
    const found:BookingService[]=[];
    for(const service of services) {
      const i={customerId,service,isActive};active(i);
      if(await load(key(i),service) || (service==="local" && legacy && await legacy.read(customerId))) found.push(service);
    }
    if(isActive?.()===false) throw unconfirmed();
    return found;
  }
  async function check(input:ReadInput):Promise<BookingRecoveryStatus>{
    return run(input,async k=>{
      const m=await load(k,input.service);active(input);
      if(!m) {
        const old=input.service==="local" && legacy ? await legacy.read(input.customerId):null;
        if(!old) return {state:"none"};
        if(!validId(old)) return {state:"legacy"};
        // Explicit read-only check of the older identifier, scoped by the current authenticated server.
        // An unscoped old ID is never used to issue a new mutation.
        let d:DraftState;
        try {
          const response=await api.get<Response<DraftState>>(base+"/"+old+"/submission",opts(input));
          active(input);
          d=checkState(response?.data,input,{version:1,service:input.service});
          if(d.id!==old) return {state:"legacy"};
        } catch {return {state:"legacy"};}
        if(d.status==="draft" || d.status==="quoted") return {state:"draft",draft:identity(d)};
        const adopted:Marker={version:1,service:input.service,draft:identity(d)};
        if(d.status==="submitted"){
          const result=await receipt(k,adopted,input,d);await legacy!.clear(input.customerId);active(input);
          return {state:"received",result};
        }
        await save(k,{...adopted,deleted:true});await legacy!.clear(input.customerId);active(input);
        return {state:"deleted"};
      }
      const d=await lookup(input,m);
      if(!d) return {state:"unknown"};
      if(d.status==="submitted") return {state:"received",result:await receipt(k,m,input,d)};
      if(d.status==="deleted") {
        await save(k,{...m,draft:identity(d),deleted:true});active(input);
        return {state:"deleted"};
      }
      if(m.receiptId || m.deleted) throw unconfirmed();
      // Do not adopt a different revision silently; resume reads and displays the authoritative draft.
      return {state:"draft",draft:identity(d)};
    });
  }
  async function acknowledge(input:ReadInput,receiptId:string):Promise<boolean>{
    return run(input,async k=>{
      const m=await load(k,input.service);active(input);
      if(!m) return true;
      if(m.receiptId!==receiptId && !(receiptId==="deleted" && m.deleted)) return false;
      await store.deleteItemAsync(k);active(input);
      return true;
    });
  }
  return {submit,check,pending,acknowledge};
}
