import {describe,expect,it,vi,beforeEach} from "vitest";
import {restoreBookingDraft} from "../src/domain/booking/draft-resume";
import type {BookingDraftSummary,BookingService} from "../src/domain/booking";
import {apiClient} from "../src/infrastructure/api/client";
import {laravelBookingRepository} from "../src/infrastructure/laravel/laravel-booking-adapter";

vi.mock("../src/infrastructure/api/client",()=>({apiClient:{get:vi.fn(),delete:vi.fn(),post:vi.fn()}}));
const summary = (service:BookingService,draft:unknown):BookingDraftSummary => ({
  id:"9",service,title:"Synthetic draft",progressLabel:"Saved",updatedAt:"2026-12-31",revision:4,
  payload:{service,draft},
});
const point = {city:"Kitwe",area:"Test",detail:"Fixture",latitude:-12.8,longitude:28.2};
const contact = {name:"Test",phone:"+260971000000"};
const completeCargo = [{id:"1",name:"Sample box",quantity:2}];
beforeEach(()=>vi.resetAllMocks());
describe("authoritative draft restoration",()=>{
  it.each(["local","intercity","import","custom"] as const)("rejects summaries and mismatched/malformed %s payloads",service=>{
    const record=summary(service,{service});
    expect(restoreBookingDraft({...record,payload:undefined})).toBeNull();
    expect(restoreBookingDraft(summary(service,null))).toBeNull();
    expect(restoreBookingDraft(summary(service,[]))).toBeNull();
    expect(restoreBookingDraft(summary(service,{service:"unknown"}))).toBeNull();
    expect(restoreBookingDraft(summary(service,{service,quantity:-1}))).toBeNull();
    expect(restoreBookingDraft(summary(service,{service,pickup:"example"}))).toBeNull();
    expect(restoreBookingDraft({...record,payload:{service,version:17,draft:{service}}})).toBeNull();
    const actual=restoreBookingDraft(record);
    expect(actual?.draft).toMatchObject({service});
    expect(actual?.draft).not.toHaveProperty("pickup");
    expect(actual?.draft).not.toHaveProperty("cargoItems");
  });
  it("returns outside-zone local routes to address selection",()=>{
    const actual=restoreBookingDraft(summary("local",{service:"local",step:"review",pickup:point,destination:{...point,detail:"Other",latitude:-12.81},vehicle:"scooter",schedule:"as_soon_as_possible",cargoItems:completeCargo}));
    expect(actual?.href).toBe("/local-delivery/route");
  });
  it("restores actual local data, discards old quote and computes next incomplete step",()=>{
    const lusaka={...point,city:"Lusaka",latitude:-15.4,longitude:28.3};
    const actual=restoreBookingDraft(summary("local",{service:"local",step:"review",pickup:lusaka,destination:{...lusaka,detail:"Other",latitude:-15.41},vehicle:"scooter",schedule:"as_soon_as_possible",
      cargoItems:[],quote:{source:"server",total:999}}));
    expect(actual?.href).toBe("/local-delivery/parcel");
    expect(actual?.draft).toMatchObject({pickup:lusaka,step:"parcel",cargoItems:[]});
    expect(actual?.draft).not.toHaveProperty("quote");
    expect(restoreBookingDraft(summary("local",{service:"local",pickup:lusaka,destination:{...lusaka,detail:"Other",latitude:-15.41},vehicle:"scooter",schedule:"as_soon_as_possible",cargoItems:completeCargo,sender:contact,receiver:contact}))?.href).toBe("/local-delivery/review");
  });
  it("requires missing pins and redirects partial nonlocal forms instead of inventing details",()=>{
    expect(restoreBookingDraft(summary("local",{service:"local",pickup:{city:"Kitwe",area:"A",detail:"B"},destination:point}))?.href).toBe("/local-delivery/route");
    expect(restoreBookingDraft(summary("intercity",{service:"intercity",originCity:"Kitwe",originLatitude:-12.8,originLongitude:28.2,destinationCity:"Ndola",destinationLatitude:-12.97,destinationLongitude:28.63}))?.href).toBe("/intercity/cargo");
    expect(restoreBookingDraft(summary("import",{service:"import",originCountry:"China",originCity:"Test",originBranchId:"1",destinationCity:"Kitwe",destinationBranchId:"2",method:"air",cargoCategory:"cargo",cargoItems:completeCargo}))?.href).toBe("/import/consignee");
    expect(restoreBookingDraft(summary("custom",{service:"custom",pickup:point,destination:point,requestType:"cargo",cargoItems:completeCargo}))?.href).toBe("/custom/details");
    expect(restoreBookingDraft(summary("custom",{service:"custom",pickup:point,destination:point,requestType:"cargo",cargoItems:completeCargo,contact}))?.href).toBe("/custom/review");
  });
  it("does not restore device file paths; preserves uploaded ID and requests reattachment",()=>{
    const result=restoreBookingDraft(summary("local",{service:"local",cargoPhotos:[
      {id:"temp",name:"photo",kind:"photo",uri:"file:///old-device"},
      {id:"uploaded-abc",fileId:"abc",name:"uploaded",kind:"photo",uri:"file:///old-device"}
    ]}));
    expect(result?.reattach).toBe(true);
    expect(result?.draft && "cargoPhotos" in result.draft ? result.draft.cargoPhotos : undefined).toEqual([{id:"uploaded-abc",fileId:"abc",name:"uploaded",kind:"photo"}]);
  });
  it("restores Laravel-normalized blank fields as incomplete, never guessed",()=>{
    const result=restoreBookingDraft(summary("custom",{service:"custom",requestDetail:null,
      pickup:{city:"Lusaka",area:null,detail:null},contact:{name:null,phone:null},
      cargoItems:[{id:"1",name:null,quantity:0,weight:null}]}));
    expect(result?.href).toBe("/custom/route");
    expect(result?.draft).toMatchObject({pickup:{city:"Lusaka",area:"",detail:""},contact:{name:"",phone:""},
      cargoItems:[{id:"1",name:"",quantity:0}]});
  });
  it("rejects malformed contacts and cargo instead of leaving them to crash screens",()=>{
    expect(restoreBookingDraft(summary("local",{service:"local",sender:{name:7,phone:"x"}}))).toBeNull();
    expect(restoreBookingDraft(summary("custom",{service:"custom",cargoItems:[{id:"1",name:"x",quantity:1.5}]}))).toBeNull();
  });
});
describe("draft API account, exact ID and revision",()=>{
  const data={id:"9",customerId:"21",status:"draft",revision:4,payload:{service:"local",draft:{service:"local"}}};
  it("verifies account on both list and exact fetch",async()=>{
    vi.mocked(apiClient.get).mockResolvedValueOnce({data:[data]});
    expect(await laravelBookingRepository.listDrafts()).toMatchObject([{id:"9",revision:4,ownerClientId:"21"}]);
    vi.mocked(apiClient.get).mockResolvedValueOnce({data});
    expect(await laravelBookingRepository.getDraft!("9","21")).toMatchObject({id:"9",revision:4});
    expect(apiClient.get).toHaveBeenLastCalledWith("/api/v1/shipment-drafts/9");
    vi.mocked(apiClient.get).mockResolvedValueOnce({data:[data,{...data,id:"10",customerId:"22"}]});
    await expect(laravelBookingRepository.listDrafts()).rejects.toThrow("account");
    for (const invalid of [{...data,id:"10"},{...data,customerId:"22"},{...data,status:"submitted"}]){
      vi.mocked(apiClient.get).mockResolvedValueOnce({data:invalid});
      await expect(laravelBookingRepository.getDraft!("9","21")).rejects.toThrow("no longer available");
    }
  });
  it("uses the displayed revision for deletion, rejects an unknown revision and propagates errors",async()=>{
    await expect(laravelBookingRepository.deleteDraft!("9")).rejects.toThrow("Refresh");
    expect(apiClient.delete).not.toHaveBeenCalled();
    vi.mocked(apiClient.delete).mockRejectedValueOnce(new Error("conflict"));
    await expect(laravelBookingRepository.deleteDraft!("9",4)).rejects.toThrow("conflict");
    expect(apiClient.delete).toHaveBeenCalledWith("/api/v1/shipment-drafts/9",{headers:{"If-Match":"4"}});
  });
});
