import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { Platform, View, type StyleProp, type ViewStyle } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { useMemo } from "react";
import { NativeMapSurface } from "@/src/features/navigation/maps/native-map-surface";
import {
  mapBehaviour,
  inferDeliveryMapService,
  type MapPurpose,
  type DeliveryMapMode,
  type DeliveryMapService,
} from "@/src/domain/delivery-map";
import type { Address, Shipment } from "@/src/domain/cargo";

export type CustomerMapMode = DeliveryMapMode;
export type MapPinPosition = "initial" | "north" | "south" | "east" | "west";
type Props = {
  mode: CustomerMapMode;
  purpose?: MapPurpose;
  pickupPulse?: boolean;
  pickup?: Address;
  destination?: Address;
  overviewPoints?: Address[];
  shipment?: Shipment;
  deliveryService?: DeliveryMapService;
  pickupPinPosition?: MapPinPosition;
  destinationPinPosition?: MapPinPosition;
  adjustingTarget?: "pickup" | "destination" | null;
  routeReady?: boolean;
  routeProgress?: number;
  searching?: boolean;
  operatorPosition?: { latitude: number; longitude: number };
  height?: number;
  fill?: boolean;
  bottomInset?: number;
  style?: StyleProp<ViewStyle>;
  onZoomChange?: (zoom: number) => void;
};
export function CustomerMap({
  mode,
  purpose = mode === "location-picker" ? "picker" : "preview",
  pickupPulse,
  pickup,
  destination,
  overviewPoints = [],
  shipment,
  deliveryService,
  routeProgress,
  searching,
  operatorPosition,
  height = 328,
  fill = false,
  bottomInset,
  style,
  onZoomChange,
}: Props) {
  const nwcColors = useNwcColors();

  const service = inferDeliveryMapService(
    deliveryService ?? shipment?.service,
    mode,
  );
  const origin = useMemo(
    () => coordinate(pickup ?? shipment?.pickup),
    [pickup, shipment?.pickup],
  );
  const endpoint = useMemo(
    () => coordinate(destination ?? shipment?.destination),
    [destination, shipment?.destination],
  );
  const routeStops = useMemo(
    () =>
      service === "custom" && overviewPoints.length
        ? overviewPoints.map(coordinate)
        : undefined,
    [service, overviewPoints],
  );
  const behaviour = mapBehaviour(
    service,
    purpose,
    mode === "completed" ||
      (!!shipment &&
        ["delivered", "failed", "cancelled"].includes(shipment.status)),
    [origin, ...(routeStops ?? []), endpoint],
  );
  if (Platform.OS === "web")
    return (
      <View
        style={[
          {
            height,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: nwcColors.tintF3F5F5,
          },
          style,
        ]}
      >
        <Text>Open the mobile app to explore the map.</Text>
      </View>
    );
  return (
    <NativeMapSurface
      requestCurrentLocation={behaviour.requestCurrentLocation}
      showControls={behaviour.showControls}
      searching={behaviour.dispatch && searching}
      pickupPulse={behaviour.dispatch && service === "local" && pickupPulse}
      operatorPosition={behaviour.dispatch ? operatorPosition : undefined}
      origin={origin}
      destination={endpoint}
      routeStops={routeStops}
      overviewPoints={
        service === "custom"
          ? undefined
          : overviewPoints.flatMap((point) => {
              const value = coordinate(point);
              return value ? [value] : [];
            })
      }
      progress={routeProgress ?? shipment?.trackingProgress?.fraction ?? 0}
      completed={mode === "completed"}
      restrictToZambia={service === "local" || mode === "live-local"}
      routeMode={behaviour.routeMode}
      height={height}
      fill={fill}
      bottomInset={bottomInset}
      style={style as object}
      onZoomChange={onZoomChange}
    />
  );
}
function coordinate(address?: Address) {
  if (
    !address ||
    !Number.isFinite(address.latitude) ||
    !Number.isFinite(address.longitude) ||
    Math.abs(address.latitude!) > 90 ||
    Math.abs(address.longitude!) > 180
  )
    return null;
  return {
    latitude: address.latitude as number,
    longitude: address.longitude as number,
    label: address.label || address.detail || address.city,
  };
}
