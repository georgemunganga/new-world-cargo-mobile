import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../src/infrastructure/api/client";
import {
  bookingQuoteRequestFromDraft,
  estimateBookingQuote,
  requireReviewedQuote,
} from "../src/infrastructure/laravel/booking-pricing";
import { laravelBookingRepository, portalSubmissionPayload } from "../src/infrastructure/laravel/laravel-booking-adapter";
import { parcelPresets } from "../src/domain/booking/parcel-presets";
import type { BookingQuote } from "../src/domain/cargo";

vi.mock("expo-modules-core", () => ({ uuid: { v4: () => crypto.randomUUID() } }));
const {markers}=vi.hoisted(()=>({markers:new Map<string,string>()}));
vi.mock("../src/infrastructure/api/client", () => ({ apiClient: { post: vi.fn(), get:vi.fn(),put:vi.fn() } }));
vi.mock("../src/infrastructure/storage/booking-submission-store",()=>({bookingSubmissionStore:{
  getItemAsync:async(k:string)=>markers.get(k)??null,
  setItemAsync:async(k:string,v:string)=>{markers.set(k,v)},
  deleteItemAsync:async(k:string)=>{markers.delete(k)}
}}));
vi.mock("../src/infrastructure/laravel/local-submission",()=>({legacyLocalSubmission:{read:async()=>null,clear:async()=>{}}}));

const draft = {
  service:"local",
  sender:{name:"Sender",phone:"+260971000000"},
  receiver:{name:"Receiver",phone:"+260977000000"},
  schedule:"as_soon_as_possible",
  pickup: {
    city: "Lusaka",
    area: "Roma",
    detail: "Roma",
    latitude: -15.36,
    longitude: 28.32,
  },
  destination: {
    city: "Lusaka",
    area: "CBD",
    detail: "CBD",
    latitude: -15.41,
    longitude: 28.28,
  },
  vehicle: "scooter",
  cargoItems: [{ id: "1", name: "Parcel", quantity: 1 }],
};
function quote(): BookingQuote {
  return {
    source: "server",
    currency: "USD",
    total: 12.5,
    formattedTotal: "USD 12.50",
    expiresAt: new Date(Date.now() + 900_000).toISOString(),
    quotePayload: { total: 12.5, currency: "USD", quoteId: "1" },
    quoteSignature: "signed",
    requestKey: JSON.stringify(bookingQuoteRequestFromDraft("local", draft)),
  };
}
beforeEach(() => {vi.resetAllMocks();markers.clear();});
function mockSubmission(service: "local" | "custom" = "local"){
  vi.mocked(apiClient.get).mockResolvedValueOnce({data:null});
  vi.mocked(apiClient.post)
    .mockImplementationOnce(async (_path,body:any,options:any)=>({data:{
      id:"17",customerId:"99",status:"draft",revision:1,service,submissionKey:options.headers["Idempotency-Key"],payload:body.payload
    }}))
    .mockResolvedValueOnce({data:{id:"booking-33",bookingId:"33",draftId:"17",reference:"OBR0000033",customerId:"99",service,status:"pending"}});
}

describe("reviewed server quotes", () => {
  it("submits a pinned custom request with an international contact and no price dependency", async () => {
    mockSubmission("custom");
    const custom = {
      service: "custom", requestType: "other", pickup: draft.pickup,
      destination: draft.destination, cargoItems: draft.cargoItems,
      contact: { name: "Test contact", phone: "0044 7700 900000" },
      quote: quote(),
    };
    await laravelBookingRepository.submitBooking({customerId:"21", service:"custom", draft:custom});
    const calls = vi.mocked(apiClient.post).mock.calls;
    expect(calls.map(([url])=>url)).not.toContain("/api/v1/bookings/quote");
    expect(calls[0][0]).toBe("/api/v1/shipment-drafts");
    const payload = JSON.parse(JSON.stringify(calls[0][1])).payload;
    expect(payload.form).toMatchObject({phone:"+447700900000",senderPhone:"+447700900000"});
    expect(payload.draft.quote).toBeUndefined();
    expect(payload.pricing.quotePayload).toBeUndefined();
    expect(payload.pricing.quoteSignature).toBeUndefined();
  });
  it("submits the displayed signed quote without requesting a replacement price", async () => {
    const reviewed = quote();
    mockSubmission();
    await laravelBookingRepository.submitBooking({
      service: "local",customerId:"21",
      draft: { ...draft, quote: reviewed },
    });
    expect(apiClient.post).toHaveBeenCalledTimes(2);
    expect(apiClient.post).toHaveBeenNthCalledWith(
      1,
      "/api/v1/shipment-drafts",
      expect.objectContaining({
        payload: expect.objectContaining({
          pricing: expect.objectContaining({
            quote: reviewed,
            quoteSignature: "signed",
          }),
        }),
      }),expect.objectContaining({headers:expect.objectContaining({"Idempotency-Key":expect.any(String)})}),
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      2,
      "/api/v1/shipment-drafts/17/submit",
      {},{headers:{"If-Match":"1","X-NWC-Booking-Account":"21"}},
    );
  });

  it.each(["missing", "expired", "changed", "unsigned", "currency"])(
    "blocks %s quotes before creating a draft",
    async (kind) => {
      const reviewed = quote();
      if (kind === "expired")
        reviewed.expiresAt = new Date(Date.now() - 1).toISOString();
      if (kind === "unsigned") reviewed.quoteSignature = undefined;
      if (kind === "currency") reviewed.currency = "ZMW";
      await expect(
        laravelBookingRepository.submitBooking({
          service: "local",customerId:"21",
          draft: {
            ...draft,
            vehicle: kind === "changed" ? "cargo_van" : draft.vehicle,
            quote: kind === "missing" ? undefined : reviewed,
          },
        }),
      ).rejects.toMatchObject({ code: "QUOTE_REQUIRED" });
      expect(apiClient.post).not.toHaveBeenCalled();
    },
  );

  it.each(["local", "intercity", "import"] as const)(
    "loads a backend USD quote for %s review",
    async (service) => {
      const input =
        service === "local"
          ? draft
          : {
              originCity: "A",
              destinationCity: "B",
              originBranchId: "1",
              destinationBranchId: "2",
            };
      vi.mocked(apiClient.post).mockResolvedValue({ data: quote() });
      const result = await estimateBookingQuote(service, input);
      expect(result).toMatchObject({
        currency: "USD",
        total: 12.5,
        formattedTotal: "USD 12.50",
      });
      expect(requireReviewedQuote(service, { ...input, quote: result })).toBe(
        result,
      );
    },
  );

  it("accepts an exact signed local ZMW quote without rounding away ngwee", async () => {
    const server = {...quote(), total:125.45, currency:"ZMW",
      formattedTotal:"K 125", quotePayload:{...quote().quotePayload,total:125.45,currency:"ZMW"}};
    vi.mocked(apiClient.post).mockResolvedValue({data:server});
    const reviewed = await estimateBookingQuote("local",draft);
    expect(reviewed).toMatchObject({currency:"ZMW",total:125.45,formattedTotal:"K 125.45"});
    expect(requireReviewedQuote("local",{...draft,quote:reviewed})).toBe(reviewed);
    vi.mocked(apiClient.post).mockReset();mockSubmission();
    await laravelBookingRepository.submitBooking({customerId:"21",service:"local",draft:{...draft,quote:reviewed}});
    expect(apiClient.post).toHaveBeenNthCalledWith(1,"/api/v1/shipment-drafts",expect.objectContaining({
      payload:expect.objectContaining({pricing:expect.objectContaining({quotePayload:server.quotePayload,quoteSignature:"signed"})})}),expect.any(Object));
  });
  it("uses the displayed per-item estimates and leaves the loaded container weight to the customer",()=>{
    expect(parcelPresets.container.initial).toBeUndefined();
    for (const [kind,group] of Object.entries(parcelPresets)) {
      const container=kind==="container";
      for (const [label,kg] of group.choices) {
        const displayed=Number(label.match(/\d+/)?.[0]);
        const shipment={originCity:"Lusaka",destinationCity:"Kitwe",packageType:container?"container":"standard",
          cargoItems:[{id:"a",name:"Goods",quantity:2,weight:kg,container,parcelSize:kind}]};
        expect(bookingQuoteRequestFromDraft("intercity",shipment)?.cargo).toMatchObject({
          totalWeight:2*displayed*(container?1000:1),packageType:shipment.packageType});
      }
    }
  });
  it("prices packed weight once and carries container and fragile handling to submission",()=>{
    const shipment={service:"intercity",originCity:"Lusaka",destinationCity:"Kitwe",packageType:"container",handling:"fragile",
      cargoItems:[{id:"a",name:"Glassware",quantity:2,weight:5},{id:"b",name:"Crates",quantity:1,weight:4000,container:true}]};
    expect(bookingQuoteRequestFromDraft("intercity",shipment)?.cargo).toMatchObject({totalWeight:4010,fragile:true,packageType:"container"});
    expect(portalSubmissionPayload("intercity",shipment)).toMatchObject({form:{handling:"fragile",packageType:"container"}});
  });
  it("requires a positive City-to-City price even on an older server",async()=>{
    vi.mocked(apiClient.post).mockResolvedValue({data:{...quote(),currency:"ZMW",total:0,
      quotePayload:{total:0,currency:"ZMW"},breakdown:{pricingStatus:"pending_operations_pricing"}}});
    await expect(estimateBookingQuote("intercity",{originCity:"A",destinationCity:"B"})).rejects.toMatchObject({code:"QUOTE_REQUIRED"});
  });
  it.each(["local","import","custom"] as const)("keeps %s manual quotation separate from a payable price", async service => {
    const input = service === "local" || service === "custom" ? draft : {originCity:"A",destinationCity:"B"};
    vi.mocked(apiClient.post).mockResolvedValue({data:{...quote(),currency:"ZMW",total:0,
      quotePayload:{total:0,currency:"ZMW"},breakdown:{pricingStatus:"pending_operations_pricing"}}});
    const reviewed = await estimateBookingQuote(service,input);
    expect(reviewed).toMatchObject({currency:"ZMW",total:0,formattedTotal:"Price to be confirmed by our team"});
    expect(requireReviewedQuote(service,{...input,quote:reviewed})).toBe(reviewed);
    vi.mocked(apiClient.post).mockResolvedValue({data:{...quote(),breakdown:{pricingStatus:"pending_operations_pricing"}}});
    await expect(estimateBookingQuote(service,input)).rejects.toMatchObject({code:"QUOTE_REQUIRED"});
  });
  it("rejects disagreement between display and signed price",async()=>{
    vi.mocked(apiClient.post).mockResolvedValue({data:{...quote(),currency:"ZMW"}});
    await expect(estimateBookingQuote("local",draft)).rejects.toMatchObject({code:"QUOTE_REQUIRED"});
  });
  it("accepts a signed domestic City-to-City ZMW price",async()=>{
    vi.mocked(apiClient.post).mockResolvedValue({data:{...quote(),currency:"ZMW",quotePayload:{total:12.5,currency:"ZMW"}}});
    expect(await estimateBookingQuote("intercity",{originCity:"A",destinationCity:"B"})).toMatchObject({formattedTotal:"K 12.50"});
  });
  it("keeps international imports in USD",async()=>{
    const service="import";
    vi.mocked(apiClient.post).mockResolvedValue({data:{...quote(),currency:"ZMW",quotePayload:{total:12.5,currency:"ZMW"}}});
    await expect(estimateBookingQuote(service,{originCity:"A",destinationCity:"B"})).rejects.toMatchObject({code:"PRICING_NOT_CONFIGURED"});
  });

  it("invalidates the reviewed quote when the scheduled pickup changes", () => {
    const input = {
      ...draft,
      schedule: "scheduled",
      scheduledAt: "2030-01-01T12:00:00.000Z",
    };
    const reviewed = {
      ...quote(),
      requestKey: JSON.stringify(bookingQuoteRequestFromDraft("local", input)),
    };
    expect(() =>
      requireReviewedQuote("local", { ...input, quote: reviewed }),
    ).not.toThrow();
    expect(() =>
      requireReviewedQuote("local", {
        ...input,
        quote: reviewed,
        scheduledAt: "2030-01-02T12:00:00.000Z",
      }),
    ).toThrow();
  });
});
