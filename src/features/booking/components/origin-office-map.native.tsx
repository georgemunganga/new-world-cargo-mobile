import { useRef, useState, useEffect } from "react";
import { View, Pressable, StyleSheet } from "react-native";
import Constants from "expo-constants";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { brandMapStyle } from "@/src/domain/navigation/brand-map-style";
import { pin } from "@/src/domain/navigation/origin-offices";
import { Text } from "@/src/shared/ui/typography";
import type { MapProps } from "./origin-office-map";
export function OriginOfficeMap({ inset, place, office, focus }: MapProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const [overview, setOverview] = useState(false);
  const point = pin(place),
    branch = pin(office);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      const center = pin(place) ?? pin(office);
      if (!center) return;
      if (overview && point && branch)
        map.current?.fitToCoordinates([point, branch], {
          edgePadding: { top: 92, left: 55, bottom: 78, right: 55 },
          animated: true,
        });
      else
        map.current?.animateCamera(
          {
            center,
            zoom: !place
              ? 6
              : place.label === place.country
                ? 5
                : place.kind === "city"
                  ? 10
                  : 14,
          },
          { duration: 680 },
        );
    }, 220);
    return () => clearTimeout(timer);
  }, [ready, place, office, focus, overview, inset]);
  useEffect(() => setOverview(false), [place, office, focus]);
  if (Constants.expoConfig?.extra?.previewWithoutMaps) return null;
  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: Math.max(0, inset - 22),
      }}
    >
      <MapView
        ref={map}
        style={StyleSheet.absoluteFillObject}
        provider={PROVIDER_GOOGLE}
        customMapStyle={brandMapStyle}
        initialRegion={{
          latitude: 18,
          longitude: 65,
          latitudeDelta: 100,
          longitudeDelta: 125,
        }}
        onMapReady={() => setReady(true)}
        mapPadding={{ top: 30, left: 0, right: 0, bottom: 26 }}
        zoomControlEnabled
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
      >
        {branch && (
          <Marker
            key={office?.id}
            coordinate={branch}
            title={office?.label}
            description="Approximate office area"
            pinColor="#FFBD00"
          />
        )}
        {point && (
          <Marker
            key={place?.id}
            coordinate={point}
            title={place?.label}
            pinColor="#003958"
          />
        )}
      </MapView>
      {point && branch && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setOverview(!overview)}
          style={{
            position: "absolute",
            top: 48,
            alignSelf: "center",
            backgroundColor: "white",
            paddingHorizontal: 18,
            paddingVertical: 11,
            borderRadius: 26,
            elevation: 4,
          }}
        >
          <Text style={{ color: "#003958", fontFamily: "Poppins_600SemiBold" }}>
            {overview ? "Zoom to place" : "Show both pins"}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
