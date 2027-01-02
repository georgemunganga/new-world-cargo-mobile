import { expect, it } from "vitest";
import { importDestination } from "../src/domain/navigation/international-route";
import { bookingQuoteRequestFromDraft as request } from "../src/infrastructure/laravel/booking-pricing";
const home = {
  city: "Lusaka",
  area: "Roma",
  detail: "Test",
  latitude: -15.41,
  longitude: 28.31,
};
const lusaka = { ...home, branchId: "1", latitude: -15.42 };
const kitwe = { ...home, city: "Kitwe", branchId: "2", latitude: -12.81 };
const branches = [kitwe, lusaka];
it("prices delivery from the nearest receiving office separately from the home pin", () => {
  const patch = importDestination(home, branches);
  expect(request("import", patch)).toMatchObject({
    receivingHub: { branchId: "1" },
    destination: { latitude: home.latitude },
    onwardDelivery: "local",
    onwardVehicleType: "scooter",
  });
});
it("changes hubs and removes previous delivery choices on collection", () => {
  const patch = importDestination(home, branches, "2");
  expect(request("import", patch)).toMatchObject({
    receivingHub: { branchId: "2" },
    onwardDelivery: "intercity",
  });
  const next = {
    ...patch,
    onwardVehicle: "small_van",
    quote: {},
    ...importDestination(lusaka, branches),
  };
  expect(request("import", next)).toMatchObject({
    receivingHub: { branchId: "1" },
    onwardDelivery: "collection",
  });
  expect(next.quote).toBeUndefined();
  expect(next.onwardVehicle).toBeUndefined();
});
it("rejects offices without valid Zambia pins or branch ids", () => {
  const patch = importDestination(home, [
    { ...lusaka, latitude: 22 },
    { ...lusaka, branchId: "0" },
  ]);
  expect(patch.receivingHubBranchId).toBeUndefined();
  expect(patch.onwardDelivery).toBeUndefined();
});
