import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { View, } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import type { ComponentProps } from "react";

export type NativeMapSurfaceProps = {
  origin: { latitude: number; longitude: number; label: string } | null;
  destination: { latitude: number; longitude: number; label: string } | null;
  routeStops?: ({latitude:number;longitude:number;label:string}|null)[];
  overviewPoints?: { latitude: number; longitude: number; label: string }[];
  showControls?: boolean;
  requestCurrentLocation?: boolean;
  progress: number;
  completed: boolean;
  restrictToZambia?: boolean;
  routeMode?: "road" | "direct";
  searching?:boolean;
  pickupPulse?:boolean;
  operatorPosition?: {latitude:number;longitude:number};
  height?: number;
  fill?: boolean;
  bottomInset?: number;
  style?: ComponentProps<"div">["style"] | object;
  onZoomChange?: (zoom: number) => void;
};

// Native targets provide the live map; unsupported targets explain availability.
export function NativeMapSurface(_props: NativeMapSurfaceProps) {
  const nwcColors = useNwcColors();

  return (
    <View
      style={{
        height: _props.height ?? 328,
        backgroundColor: nwcColors.tintEEF2F2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text>Open the mobile app to explore the map.</Text>
    </View>
  );
}
