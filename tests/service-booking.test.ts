import { describe, expect, it } from "vitest";
import {
  isImportReady,
  isIntercityReady,
  isRouteComplete,
} from "../src/domain/booking/service-booking";

describe("service-specific booking readiness", () => {
  it("requires a freight method and core import route, cargo, and consignee information", () => {
    const draft = {
      service: "import" as const,
      method: "air" as const,
      originCountry: "China",
      originCity: "Guangzhou",
      originBranchId: "4",
      destinationCity: "Lusaka",
      destinationBranchId: "1",
      cargoCategory: "general",
      cargoItems: [{id:"1",name:"Box",quantity:1}],
      consignee: { name: "Chanda Mwila", phone: "+260971000000" },
    };
    expect(isImportReady(draft)).toBe(true);
    expect(
      isImportReady({
        ...draft,
        destinationBranchId: undefined,
        destinationLatitude: -15.38, destinationLongitude: 28.32,
        destinationAddress: {
          city: "Lusaka",
          area: "Roma",
          detail: "Home address",
          latitude: -15.38,
          longitude: 28.32,
        },
      }),
    ).toBe(true);
    expect(isImportReady({ ...draft, method: undefined })).toBe(false);
    expect(
      isImportReady({
        ...draft,
        consignee: { name: "", phone: "+260971000000" },
      }),
    ).toBe(false);
  });

  it("requires a city route, cargo, contacts, and fulfilment method for City-to-City", () => {
    const draft = {
      service: "intercity" as const,
      originCity: "Lusaka",
      originBranchId: "1",
      destinationCity: "Kitwe",
      destinationBranchId: "3",
      cargoCategory: "cartons",
      cargoItems: [{id:"1",name:"Box",quantity:1,weight:2}],
      originLatitude:-15.40, originLongitude:28.30, destinationLatitude:-12.82, destinationLongitude:28.21,
      sender: { name: "Chanda", phone: "+260971000000" },
      receiver: { name: "Mwila", phone: "+260977000000" },
      fulfilment: "collection" as const,
    };
    expect(isIntercityReady(draft)).toBe(true);
    for (const weight of [undefined,0,-1]) {
      expect(isIntercityReady({...draft,cargoItems:[{...draft.cargoItems[0],weight}]})).toBe(false);
    }
    expect(isIntercityReady({...draft,destinationBranchId:undefined})).toBe(false);
    expect(isIntercityReady({...draft,originBranchId:undefined})).toBe(true);
    expect(isIntercityReady({...draft,destinationBranchId:undefined,fulfilment:"door_delivery"})).toBe(true);
    expect(
      isIntercityReady({
        ...draft,
        fulfilment:"door_delivery",
        originBranchId: undefined,
        destinationBranchId: undefined,
      }),
    ).toBe(true);
    expect(
      isIntercityReady({ ...draft, receiver: { name: "Mwila", phone: "" } }),
    ).toBe(false);
    expect(isIntercityReady({ ...draft, fulfilment: undefined })).toBe(false);
  });

  it("uses the same complete pickup and destination rule for route-first services", () => {
    const pickup = { city: "Lusaka", area: "Longacres", detail: "Cairo Road" };
    const destination = {
      city: "Lusaka",
      area: "Roma",
      detail: "Great East Road",
    };
    expect(isRouteComplete(pickup, destination)).toBe(true);
    expect(isRouteComplete(pickup, { ...destination, detail: "" })).toBe(false);
  });
});
