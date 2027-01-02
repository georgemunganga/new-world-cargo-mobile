import {describe,expect,it,vi} from "vitest";
import fixture from "./fixtures/mobile-booking-v1.json";
import {bookingIssues,parseCargoQuantity,cargoIssues} from "../src/domain/booking/booking-validation";
import {portalSubmissionPayload,laravelBookingRepository} from "../src/infrastructure/laravel/laravel-booking-adapter";
import {apiClient} from "../src/infrastructure/api/client";
import {bookingQuoteRequestFromDraft} from "../src/infrastructure/laravel/booking-pricing";
import type {BookingService} from "../src/domain/booking";

// Exercise the native credential and storage paths without changing web defaults.
vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("../src/infrastructure/api/client",()=>({apiClient:{post:vi.fn()}}));
vi.mock("../src/infrastructure/laravel/local-submission",()=>({legacyLocalSubmission:{read:async()=>null,clear:async()=>{}}}));
const pickup={city:"Lusaka",area:"Roma",detail:"Fixture pickup",latitude:-15.3665,longitude:28.3206};
const destination={city:"Lusaka",area:"CBD",detail:"Fixture destination",latitude:-15.4162,longitude:28.3074};
const contact={name:"Fixture contact",phone:"0971000000"};
const cargoItems=[{id:"row1",name:"Synthetic box",quantity:2,weight:2,amount:3.5}];
const local={service:"local",pickup,destination,sender:contact,receiver:contact,cargoItems,vehicle:"scooter",schedule:"as_soon_as_possible"};
const intercity={service:"intercity",originCity:"Lusaka",originLatitude:pickup.latitude,originLongitude:pickup.longitude,originAddress:pickup,
  destinationCity:"Kitwe",destinationLatitude:-12.8024,destinationLongitude:28.2132,
  destinationAddress:{city:"Kitwe",area:"Central",detail:"Fixture address",latitude:-12.8024,longitude:28.2132},
  sender:contact,receiver:contact,cargoItems,fulfilment:"door_delivery",schedule:"next_available"};
const imported={service:"import",originCountry:"China",originCity:"Guangzhou",originBranchId:"9",
  destinationCity:"Lusaka",destinationBranchId:"1",method:"air",consignee:contact,
  supplier:{name:"Fixture Supplier",phone:"+8613800000000",email:"fixture@example.test"},cargoItems};
const custom={service:"custom",pickup:{city:"London",area:"Test",detail:"Fixture"},destination:{city:"Lusaka",area:"CBD",detail:"Fixture"},
  cargoItems,contact:{name:"Fixture",phone:"+447700900000"},requestType:"other"};
const cases={local,intercity,import:imported,custom};
const now=Date.parse("2026-12-31T12:00:00Z");
describe("Milestone 2C — booking validation",()=>{
  it.each(Object.entries(cases))("accepts a complete %s request with exact projection",(service,draft)=>{
    expect(bookingIssues(service as BookingService,draft,now)).toEqual([]);
    const p=portalSubmissionPayload(service,draft);
    expect(JSON.parse(JSON.stringify(p))).toEqual(fixture[service as keyof typeof fixture]);
    expect(p.version).toBe(1);
    expect(p.cargoRows).toEqual([{name:"Synthetic box",quantity:2,weight:2,amount:3.5}]);
    expect(p.form.phone).toMatch(/^\+/);
    expect(p.pricing.request.cargo.totalWeight).toBe(4);
    expect(p.pricing.request.cargo.declaredValue).toBe(7);
  });
  it.each(["","0","-1","1.5","1e3","100001","NaN","Infinity"," 2"])("does not coerce quantity %s",value=>expect(parseCargoQuantity(value)).toBe(0));
  it.each([0,-1,1.5,NaN,Infinity,100001,"2",null])("rejects invalid row quantity %s even next to a valid row",quantity=>{
    const items=[...cargoItems,{id:"row2",name:"Another",quantity}];
    expect(cargoIssues(items)).not.toEqual([]);
    expect(bookingQuoteRequestFromDraft("local",{...local,cargoItems:items}).cargo.items).toEqual([]);
  });
  it("rejects duplicate IDs, negative or nonfinite amounts and excess totals",()=>{
    expect(cargoIssues([...cargoItems,...cargoItems])).not.toEqual([]);
    for(const patch of [{weight:-1},{weight:null},{weight:60000},{amount:Infinity},{amount:6e11},{name:" ".repeat(2)}])
      expect(cargoIssues([{...cargoItems[0],...patch}])).not.toEqual([]);
    expect(cargoIssues(Array.from({length:101},(_,i)=>({...cargoItems[0],id:String(i)})))).not.toEqual([]);
  });
  it("fails before any network or upload, and preserves incomplete saves",async()=>{
    vi.mocked(apiClient.post).mockReset();
    const partial={...local,cargoItems:[{...cargoItems[0],quantity:0}]};
    expect(portalSubmissionPayload("local",partial).cargoRows[0].quantity).toBe(0);
    await expect(laravelBookingRepository.submitBooking({customerId:"21",service:"local",draft:partial})).rejects.toMatchObject({code:"VALIDATION_FAILED"});
    expect(apiClient.post).not.toHaveBeenCalled();
  });
  it("rejects invalid route, phone, supplier and scheduling values per service",()=>{
    const invalid:[BookingService,unknown][]=[
      ["local",{...local,destination:pickup}],["local",{...local,destination:{...destination,latitude:undefined}}],
      ["local",{...local,receiver:{name:"A",phone:"+447700900000"}}],
      ["local",{...local,schedule:"scheduled",scheduledAt:"2026-02-31T12:00:00Z"}],
      ["local",{...local,schedule:"scheduled",scheduledAt:"2026-12-31T11:59:59Z"}],
      ["local",{...local,vehicle:undefined}],["intercity",{...intercity,destinationLatitude:0}],
      ["intercity",{...intercity,destinationLatitude:-12.8}],["intercity",{...intercity,fulfilment:"bogus"}],
      ["import",{...imported,originCountry:"Zambia"}],["import",{...imported,originBranchId:undefined}],
      ["import",{...imported,destinationBranchId:undefined}],["import",{...imported,method:"road"}],
      ["import",{...imported,supplier:{...imported.supplier,email:"bad@"}}],
      ["custom",{...custom,contact:undefined}],["custom",{...custom,requestType:"unknown"}],
      ["custom",{...custom,pickup:{...custom.pickup,detail:" "}}],
    ];
    for(const [service,draft] of invalid) expect(bookingIssues(service,draft,now),service).not.toEqual([]);
    expect(bookingIssues("local",{...local,schedule:"scheduled",scheduledAt:"2026-12-31T12:00:00Z"},now)).toEqual([]);
  });
});

it("requires a branch for collection and a non-branch address for door delivery",()=>{
 const collection={...intercity,fulfilment:"collection"};
 const atBranch={...collection,destinationBranchId:"4",destinationAddress:{...collection.destinationAddress,branchId:"4"}};
 expect(bookingIssues("intercity",collection).some(i=>i.section==="route")).toBe(true);
 expect(bookingIssues("intercity",atBranch)).toEqual([]);
 expect(bookingIssues("intercity",{...atBranch,fulfilment:"door_delivery"}).some(i=>i.section==="route")).toBe(true);
});

describe("booking contact country codes",()=>{
 const receiver={name:"Receiver",phone:"0044 7700 900000"};
 const sender={name:"Sender",phone:"+86 138 0000 0000"};
 it.each([
   ["import",{...imported,consignee:receiver,supplier:sender}],
   ["intercity",{...intercity,receiver,sender}],
 ] as const)("accepts and preserves international numbers on %s",(service,draft)=>{
   expect(bookingIssues(service,draft,now)).toEqual([]);
   expect(portalSubmissionPayload(service,draft).form).toMatchObject({phone:"+447700900000",senderPhone:"+8613800000000"});
 });
 it.each([
   ["intercity",{...intercity,receiver:{...receiver,phone:"202 555 0123"},sender:{...sender,phone:"(212) 555-0199"}}],
   ["import",{...imported,consignee:{...receiver,phone:"202 555 0123"},supplier:{...sender,phone:"(212) 555-0199"}}],
   ["custom",{...custom,contact:{...receiver,phone:"202 555 0123"}}],
 ] as const)("accepts national contact numbers without inventing a country code on %s",(service,draft)=>{
   expect(bookingIssues(service,draft,now)).toEqual([]);
   expect(portalSubmissionPayload(service,draft).form).toMatchObject({phone:"2025550123",senderPhone:service==="custom"?"2025550123":"2125550199"});
 });
 it("keeps local numbers Zambian and leaves optional supplier phones blank",()=>{
   expect(portalSubmissionPayload("local",local).form.phone).toBe("+260971000000");
   expect(bookingIssues("local",{...local,receiver:{...receiver,phone:"2025550123"}},now).map(i=>i.field)).toEqual(["receiver"]);
   expect(bookingIssues("import",{...imported,supplier:{phone:""}},now)).toEqual([]);
 });
 it.each(["123456789","12345678901","2025550123x","0000000000","++447700900000"])("rejects invalid booking number %s",phone=>{
   expect(bookingIssues("intercity",{...intercity,sender:{...sender,phone}},now).map(i=>i.field)).toEqual(["sender"]);
 });
 it("revalidates both numbers when switching to local",()=>{
   expect(bookingIssues("local",{...local,sender,receiver},now).map(issue=>issue.field)).toEqual(["sender","receiver"]);
 });
 it("rejects malformed international numbers",()=>{
   const invalid={name:"Bad",phone:"+123"};
   expect(bookingIssues("import",{...imported,consignee:invalid,supplier:invalid},now).map(issue=>issue.field)).toEqual(["consignee","supplier"]);
 });
});

describe("custom request review",()=>{
 it.each(["business","cargo","other"])("sends %s instructions, contact and manual stops",requestType=>{
 const draft={...custom,requestType,requestDetail:"Loading bay B",pickup:{detail:"Gate 2",area:"Roma",city:"Lusaka"},destination:{detail:"Office 1",area:"CBD",city:"Kitwe"}};
 expect(bookingIssues("custom",draft)).toEqual([]);
 expect(portalSubmissionPayload("custom",draft).form).toMatchObject({requestType,instructions:"Loading bay B",pickup:"Gate 2, Roma, Lusaka",destination:"Office 1, CBD, Kitwe",phone:draft.contact.phone});
 });
});
