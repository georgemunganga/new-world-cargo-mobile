import {describe,expect,it,vi} from "vitest";
import {createBookingSubmissionRecovery,type BookingMarkerStore} from "../src/infrastructure/laravel/booking-submission-recovery";
import type {BookingService} from "../src/domain/booking";
import {MobileApiError} from "../src/infrastructure/api/errors";

const key="8d515700-512c-4d65-96d0-29aab5a78001",key2="8d515700-512c-4d65-96d0-29aab5a78002";
const scope="https://fixture.example.test";
const services:BookingService[]=["local","intercity","import","custom"];
function markerStore(){
  const rows=new Map<string,string>();
  const store:BookingMarkerStore={getItemAsync:async k=>rows.get(k)??null,setItemAsync:async(k,v)=>{rows.set(k,v)},deleteItemAsync:async k=>{rows.delete(k)}};
  return {rows,store};
}
function server(){
  const state=new Map<string,any>(),keys=new Map<string,string>(),calls:{method:string;path:string;headers:any}[]=[];
  let next=0,bookings=0;
  let loss:"create"|"submit"|"put"|null=null;
  let offline=false;
  const ensure=(path:string,options:any,method:string)=>{
    calls.push({method,path,headers:options?.headers});
    if(offline)throw new MobileApiError("NETWORK_UNAVAILABLE","offline");
    return options?.headers?.["X-NWC-Booking-Account"];
  };
  const fail=(s:string)=>{if(loss===s){loss=null;throw new MobileApiError("TIMEOUT","lost response");}};
  const reply=(d:any)=>({data:d?JSON.parse(JSON.stringify(d)):null});
  const api={
    get:async(path:string,options:any)=>{
      const owner=ensure(path,options,"GET");
      if(path.includes("/requests/"))return reply(state.get(keys.get(owner+"/"+path.split("/").at(-1))??""));
      const id=path.split("/").at(-2)!;const d=state.get(id);
      if(!d || d.account!==owner)throw new MobileApiError("NOT_FOUND","not found",{status:404});
      return reply(d);
    },
    post:async(path:string,body:any,options:any)=>{
      const owner=ensure(path,options,"POST");
      if(path.endsWith("/submit")){
        const id=path.split("/").at(-2)!;const d=state.get(id);
        if(!d || d.account!==owner)throw Error("wrong account");
        if(d.status==="submitted")return reply(d.booking);
        if(d.status==="deleted" || Number(options.headers["If-Match"])!==d.revision)throw new MobileApiError("CONFLICT","stale");
        bookings++;d.status="submitted";d.revision++;d.onlineBookingId=String(bookings);
        d.booking={id:"booking-"+bookings,bookingId:String(bookings),draftId:id,reference:"OBR-"+bookings,customerId:d.customerId,service:d.service,status:"pending"};
        fail("submit");return reply(d.booking);
      }
      const requestKey=options.headers["Idempotency-Key"];
      const known=keys.get(owner+"/"+requestKey);
      if(known)return reply(state.get(known));
      const id=String(++next);
      const d={id,account:owner,customerId:owner==="1"?"91":"92",revision:1,status:"draft",submissionKey:requestKey,service:body.payload.service,payload:body.payload};
      state.set(id,d);keys.set(owner+"/"+requestKey,id);fail("create");return reply(d);
    },
    put:async(path:string,body:any,options:any)=>{
      const owner=ensure(path,options,"PUT");const d=state.get(path.split("/").at(-1)!);
      if(!d || d.account!==owner || d.status!=="draft" || d.revision!==Number(options.headers["If-Match"]))throw new MobileApiError("CONFLICT","stale");
      d.payload=body.payload;d.revision++;fail("put");return reply(d);
    },
  };
  return {api:api as any,state,calls,bookings:()=>bookings,lose:(s:"create"|"submit"|"put")=>{loss=s},offline:(v:boolean)=>{offline=v}};
}
const input=(service:BookingService,customerId="1",details="box")=>({service,customerId,validate:vi.fn(),prepare:vi.fn(async()=>({service,form:{details}}))});
describe("Milestone 2D durable booking operation",()=>{
  it.each(services)("recovers %s lost create and lost submit without another draft or booking",async service=>{
    const s=server(),m=markerStore(),first=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    s.lose("create");await expect(first.submit(input(service))).rejects.toThrow("lost response");
    expect(s.state.size).toBe(1);expect(s.bookings()).toBe(0);expect([...m.rows.values()][0]).not.toContain("details");
    const second=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key2);
    s.lose("submit");await expect(second.submit(input(service))).rejects.toThrow("lost response");
    expect(s.state.size).toBe(1);expect(s.bookings()).toBe(1);
    const third=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key2),retry=input(service);
    retry.validate.mockImplementation(()=>{throw Error("old price expired")});
    const count=s.calls.length;
    expect(await third.submit(retry)).toMatchObject({id:"booking-1",reference:"OBR-1",service});
    expect(retry.prepare).not.toHaveBeenCalled();
    expect(s.calls.slice(count).map(c=>c.method)).toEqual(["GET"]);
    expect(await third.pending("1")).toEqual([service]);
    expect(await third.acknowledge({service,customerId:"1"},"booking-99")).toBe(false);
    expect(await third.acknowledge({service,customerId:"1"},"booking-1")).toBe(true);
    expect(await third.pending("1")).toEqual([]);
  });
  it("persists key before any create; storage failure prevents network",async()=>{
    const s=server(),m=markerStore();m.store.setItemAsync=async()=>{throw Error("disk full")};
    await expect(createBookingSubmissionRecovery(s.api,m.store,scope,()=>key).submit(input("custom"))).rejects.toThrow("disk full");
    expect(s.calls).toEqual([]);
  });
  it("does not send against an older backend that lacks the exact lookup",async()=>{
    const s=server(),m=markerStore();s.api.get=vi.fn().mockRejectedValue(new MobileApiError("NOT_FOUND","old server",{status:404}));
    await expect(createBookingSubmissionRecovery(s.api,m.store,scope,()=>key).submit(input("local"))).rejects.toThrow("old server");
    expect(s.calls).toEqual([]);expect(m.rows.size).toBe(1);
  });
  it("read-only status yields unknown, open and received without POST",async()=>{
    const s=server(),m=markerStore(),r=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    s.offline(true);await expect(r.submit(input("custom"))).rejects.toThrow("offline");
    s.offline(false);const n=s.calls.length;
    expect(await r.check({customerId:"1",service:"custom"})).toEqual({state:"unknown"});
    expect(s.calls.slice(n).map(c=>c.method)).toEqual(["GET"]);
    s.lose("create");await expect(r.submit(input("custom"))).rejects.toThrow();
    expect(await r.check({customerId:"1",service:"custom"})).toMatchObject({state:"draft",draft:{id:"1",revision:1}});
    s.lose("submit");await expect(r.submit(input("custom"))).rejects.toThrow();
    expect(await r.check({customerId:"1",service:"custom"})).toMatchObject({state:"received",result:{id:"booking-1"}});
  });
  it("allows a new identical booking only after explicit receipt acknowledgement",async()=>{
    const s=server(),m=markerStore();let i=0;const r=createBookingSubmissionRecovery(s.api,m.store,scope,()=>i++?key2:key);
    expect(await r.submit(input("local"))).toMatchObject({id:"booking-1"});
    expect(await r.submit(input("local"))).toMatchObject({id:"booking-1"});
    await r.acknowledge({service:"local",customerId:"1"},"booking-1");
    expect(await r.submit(input("local"))).toMatchObject({id:"booking-2"});
    expect(s.bookings()).toBe(2);
  });
  it("preserves exact shared draft identity and replays from a second device",async()=>{
    const s=server(),m=markerStore(),a=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    s.lose("create");await expect(a.submit(input("intercity"))).rejects.toThrow();
    const sourceDraft={id:"1",ownerClientId:"91",revision:1};
    const other=markerStore(),b=createBookingSubmissionRecovery(s.api,other.store,scope,()=>key2);
    const result=await b.submit({...input("intercity"),sourceDraft});
    expect(result.id).toBe("booking-1");
    expect((await a.submit(input("intercity"))).id).toBe(result.id);
    expect(s.state.size).toBe(1);expect(s.bookings()).toBe(1);
  });
  it("blocks revision change until the exact latest draft is reviewed; handles ambiguous update",async()=>{
    const s=server(),m=markerStore(),r=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    s.lose("create");await expect(r.submit(input("custom"))).rejects.toThrow();
    s.lose("put");await expect(r.submit(input("custom","1","edited"))).rejects.toThrow();
    expect(s.state.get("1").revision).toBe(2);
    const n=s.calls.length;await expect(r.submit(input("custom","1","edited"))).rejects.toMatchObject({code:"CONFLICT"});
    expect(s.calls.slice(n).map(c=>c.method)).toEqual(["GET"]);
    expect(await r.submit({...input("custom","1","edited"),sourceDraft:{id:"1",ownerClientId:"91",revision:2}})).toMatchObject({id:"booking-1"});
    expect(s.state.size).toBe(1);
  });
  it("handles simultaneous same-draft submission across two isolated device runtimes",async()=>{
    const s=server(),m=markerStore(),a=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    s.lose("create");await expect(a.submit(input("intercity"))).rejects.toThrow();
    const sourceDraft={id:"1",ownerClientId:"91",revision:1},other=markerStore();
    // Separate module singleton emulates another app process; the shared server
    // is a fake, so this is not a substitute for MariaDB row-lock testing.
    vi.resetModules();
    const {createBookingSubmissionRecovery:otherRuntime}=await import("../src/infrastructure/laravel/booking-submission-recovery");
    const b=otherRuntime(s.api,other.store,scope,()=>key2);
    const out=await Promise.all([a.submit({...input("intercity"),sourceDraft}),b.submit({...input("intercity"),sourceDraft})]);
    expect(out.map(x=>x.id)).toEqual(["booking-1","booking-1"]);
    expect(s.bookings()).toBe(1);expect(s.state.size).toBe(1);
  });
  it("accepts Laravel-normalized blank strings without sending a redundant update",async()=>{
    const s=server(),m=markerStore(),r=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    const original=s.api.post;
    s.api.post=async (path:string,body:any,opts:any)=>{
      if(!path.endsWith("/submit")){
        const normalized=JSON.parse(JSON.stringify(body,(_,v)=>typeof v==="string"?v.trim()||null:v));
        return original(path,normalized,opts);
      }
      return original(path,body,opts);
    };
    expect(await r.submit(input("custom","1"," "))).toMatchObject({id:"booking-1"});
    expect(s.calls.filter(c=>c.method==="PUT")).toHaveLength(0);
  });
  it("guards same-process concurrent taps and reuses committed result",async()=>{
    const s=server(),m=markerStore(),r=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    const results=await Promise.allSettled([r.submit(input("local")),r.submit(input("local")),r.submit(input("local"))]);
    expect(results.filter(x=>x.status==="fulfilled")).toHaveLength(1);expect(s.bookings()).toBe(1);
  });
  it("separates account, service, and host; account switch halts before mutation",async()=>{
    const s=server(),m=markerStore(),r=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    s.lose("create");await expect(r.submit(input("local"))).rejects.toThrow();
    expect(await r.pending("2")).toEqual([]);
    expect(await createBookingSubmissionRecovery(s.api,m.store,scope+"/other",()=>key).pending("1")).toEqual([]);
    expect(await r.pending("1")).toEqual(["local"]);
    const n=s.calls.length;
    await expect(r.submit({...input("import"),isActive:()=>false})).rejects.toThrow();
    expect(s.calls.length).toBe(n);
    expect(await r.submit(input("local","2"))).toMatchObject({id:"booking-1"});
    expect(s.state.size).toBe(2);
  });
  it("never trusts a mismatched receipt or clears unresolved records",async()=>{
    const s=server(),m=markerStore(),r=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    s.lose("submit");await expect(r.submit(input("local"))).rejects.toThrow();
    s.state.get("1").booking.draftId="99";
    await expect(r.check({service:"local",customerId:"1"})).rejects.toThrow();
    expect(await r.acknowledge({service:"local",customerId:"1"},"booking-1")).toBe(false);
    expect(await r.pending("1")).toEqual(["local"]);
    expect(s.bookings()).toBe(1);
  });
  it("only acknowledges an exact deleted tombstone, never creates using its key",async()=>{
    const s=server(),m=markerStore(),r=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key);
    s.lose("create");await expect(r.submit(input("import"))).rejects.toThrow();
    const d=s.state.get("1");d.status="deleted";d.payload=null;d.revision++;
    await expect(r.submit(input("import"))).rejects.toThrow("deleted");
    expect(await r.check({service:"import",customerId:"1"})).toEqual({state:"deleted"});
    expect(await r.acknowledge({service:"import",customerId:"1"},"deleted")).toBe(true);
    expect(s.bookings()).toBe(0);expect(s.state.size).toBe(1);
  });
  it("does not silently adopt an unscoped legacy local marker",async()=>{
    const s=server(),m=markerStore();const read=vi.fn(async()=>"1"),clear=vi.fn(async()=>{});
    const r=createBookingSubmissionRecovery(s.api,m.store,scope,()=>key,{read,clear});
    await expect(r.submit(input("local"))).rejects.toThrow("older local request");
    expect(s.calls).toEqual([]);expect(clear).not.toHaveBeenCalled();
  });
});
