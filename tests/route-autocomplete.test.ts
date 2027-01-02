import { beforeEach, describe, expect, it, vi } from "vitest";
const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("../src/infrastructure/api/client", () => ({ apiClient: { get } }));
const offices = [
  { id: 1, name: "Lusaka office", city: "Lusaka", country: "Zambia", countryCode: "ZM", latitude: -15.4, longitude: 28.3 },
  { id: 2, name: "Kitwe office", city: "Kitwe", country: "Zambia", countryCode: "ZM", latitude: -12.8, longitude: 28.2 },
  { id: 3, name: "China office", city: "Guangzhou", country: "China", countryCode: "CN", latitude: 23.3, longitude: 113.7 },
];
beforeEach(() => { vi.resetModules(); get.mockReset(); get.mockResolvedValue({ data: { offices } }); });
describe("configured route suggestions", () => {
  it("does not invent sample locations before reference data loads", async () => {
    const routes = await import("../src/infrastructure/maps/route-autocomplete");
    expect(routes.searchRouteSuggestions("local", "roma")).toEqual([]);
  });
  it("restricts local offices to the configured local service city", async () => {
    const routes = await import("../src/infrastructure/maps/route-autocomplete");
    await routes.loadRouteReferenceData();
    expect(routes.searchRouteSuggestions("local", "", { city: "Lusaka", latitude: -15.4, longitude: 28.3 }).map((p) => p.branchId)).toEqual(["1"]);
    expect(routes.searchRouteSuggestions("local", "", { city: "Kitwe", latitude: -12.8, longitude: 28.2 }).map((p) => p.branchId)).toEqual([]);
    expect(routes.searchRouteSuggestions("local", "")).toEqual([]);
    expect(routes.searchRouteSuggestions("local", "kitwe")).toEqual([]);
    expect(routes.searchRouteSuggestions("local", "china")).toEqual([]);
  });
  it("offers configured domestic branches for intercity routes", async () => {
    const routes = await import("../src/infrastructure/maps/route-autocomplete");
    await routes.loadRouteReferenceData();
    expect(routes.searchRouteSuggestions("intercity", "kitwe")[0].branchId).toBe("2");
    expect(routes.searchRouteSuggestions("intercity", "china")).toEqual([]);
  });
  it("preserves exact backend branch coordinates when selected", async () => {
    const routes = await import("../src/infrastructure/maps/route-autocomplete");
    await routes.loadRouteReferenceData();
    expect(routes.routeSuggestionToAddress(routes.searchRouteSuggestions("import", "china")[0])).toMatchObject({ branchId: "3", latitude: 23.3, longitude: 113.7 });
  });
  it("does not substitute sample branches after network failure", async () => {
    get.mockRejectedValue(new Error("offline"));
    const routes = await import("../src/infrastructure/maps/route-autocomplete");
    await routes.loadRouteReferenceData();
    expect(routes.searchRouteSuggestions("import", "")).toEqual([]);
  });
  it("reports supported countries from configured offices", async () => {
    const routes = await import("../src/infrastructure/maps/route-autocomplete");
    await routes.loadRouteReferenceData();
    expect(routes.routeGuardForSearch("import", "").supportedCountries).toEqual(["China", "Zambia"]);
    expect(routes.routeGuardForSearch("import", "Canada").supported).toBe(false);
  });
});

it("shows foreign offices even when the first six results are Zambian",async()=>{
 get.mockResolvedValueOnce({data:{offices:[...Array.from({length:7},(_,i)=>({...offices[0],id:10+i,name:"Zambia "+i})),offices[2]]}});
 const routes=await import("../src/infrastructure/maps/route-autocomplete");
 await routes.loadRouteReferenceData();
 expect(routes.importOffices("from","").map(x=>x.city)).toEqual(["Guangzhou"]);
 expect(routes.importOffices("to","")).toHaveLength(7);
 expect(routes.importOffices("from","Lusaka")).toHaveLength(0);
});

it("loads the directory with the customer session and retries a failed request",async()=>{
 const routes=await import("../src/infrastructure/maps/route-autocomplete");
 get.mockRejectedValueOnce(new Error("offline"));
 expect(await routes.loadRouteReferenceData()).toEqual([]);
 expect(await routes.loadRouteReferenceData()).toHaveLength(3);
 expect(get).toHaveBeenCalledWith("/api/v1/reference-data",{auth:true});
});

it("does not use the province centre for a named Lusaka office",async()=>{
 const routes=await import("../src/infrastructure/maps/route-autocomplete");
 get.mockResolvedValueOnce({data:{offices:[{...offices[0],city:"Lusaka Province",latitude:-15.5,longitude:29.8},offices[1]]}});
 await routes.loadRouteReferenceData();
 expect(routes.importOffices("to","")[0]).toMatchObject({city:"Lusaka",longitude:28.3228});
 expect(routes.importOffices("to","")[1]).toMatchObject({city:"Kitwe",longitude:28.2});
});

it("suggests the nearest collection office first without selecting or hiding other branches",async()=>{
 const routes=await import("../src/infrastructure/maps/route-autocomplete");
 await routes.loadRouteReferenceData();
 const nearby={latitude:-12.82,longitude:28.2};
 expect(routes.importOffices("to","",nearby).map(item=>item.city)).toEqual(["Kitwe","Lusaka"]);
 expect(routes.importOffices("to","Lusaka",nearby).map(item=>item.city)).toEqual(["Lusaka"]);
 expect(routes.importOffices("from","",nearby).map(item=>item.city)).toEqual(["Guangzhou"]);
});
