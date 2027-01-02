import type { Address, Shipment } from "@/src/domain/cargo";

// These anchors are for a country/city overview, never a parcel's live location.
const overviewAnchors: Record<string, [number, number]> = {
  guangzhou: [23.1291, 113.2644],
  shenzhen: [22.5431, 114.0579],
  yiwu: [29.31, 120.08],
  shanghai: [31.23, 121.47],
  // Regional overview centred on the provincial capital, never an office pin.
  guangdong: [23.1291, 113.2644],
  china: [35.86, 104.2],
  zambia: [-13.13, 27.85],
  lusaka: [-15.3875, 28.3228],
  kitwe: [-12.8024, 28.2132],
  ndola: [-12.9587, 28.6366],
  livingstone: [-17.8419, 25.8543],
  kabwe: [-14.4469, 28.4464],
  nakonde: [-9.342, 32.745],
  "dar es salaam": [-6.7924, 39.2083],
  dubai: [25.2048, 55.2708],
  tanzania: [-6.37, 34.89],
  zimbabwe: [-19.02, 29.15],
};
function hasPoint(address: Address) {
  return Number.isFinite(address.latitude) && Number.isFinite(address.longitude)
    && Math.abs(address.latitude!) <= 90 && Math.abs(address.longitude!) <= 180;
}
function overviewAddress(address: Address) {
  if (hasPoint(address))
    return address;
  const location = [address.city, address.area, address.detail]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  // Match cities before provinces and countries regardless of spelling length.
  const regions = ["guangdong", "china", "zambia", "tanzania", "zimbabwe"];
  const cities = Object.keys(overviewAnchors).filter(name => !regions.includes(name));
  const place = [...cities, ...regions]
    .find((name) => new RegExp(`\\b${name}\\b`, "i").test(location));
  const anchor = place ? overviewAnchors[place] : undefined;
  return anchor
    ? { ...address, latitude: anchor[0], longitude: anchor[1] }
    : address;
}
export function trackingRouteOverview(shipment: Shipment) {
  const pickup = overviewAddress(shipment.pickup);
  const destination = overviewAddress(shipment.destination);
  const mapped = hasPoint(pickup)
    ? hasPoint(destination) ? "both" : "origin"
    : hasPoint(destination) ? "destination" : "none";
  return {
    mapped,
    pickup,
    destination,
    approximate:
      pickup !== shipment.pickup || destination !== shipment.destination,
  };
}
