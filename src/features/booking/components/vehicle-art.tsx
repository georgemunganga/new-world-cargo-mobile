import { Image } from "react-native";
import type { LocalDeliveryVehicle } from "@/src/domain/cargo";
const images = {
  scooter: require("@/assets/images/services/new-world-scooter.png"),
  small_van: require("@/assets/images/services/new-world-van.png"),
  cargo_van: require("@/assets/images/services/new-world-truck.png"),
};
export function VehicleArt({
  vehicle,
  small = false,
}: {
  vehicle: LocalDeliveryVehicle;
  small?: boolean;
}) {
  return (
    <Image
      accessible={false}
      source={images[vehicle]}
      fadeDuration={0}
      resizeMode="contain"
      style={{ width: small ? 46 : "100%", height: small ? 38 : 60 }}
    />
  );
}
