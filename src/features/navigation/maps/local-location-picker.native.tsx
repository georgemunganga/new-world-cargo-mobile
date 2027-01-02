import { AppIcon } from "@/src/shared/ui/app-icon";
import Constants from "expo-constants";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { MapLoadingOverlay } from "@/src/features/navigation/maps/map-loading-overlay";
import { Skeleton, SkeletonGroup } from "@/src/shared/ui/skeleton";
import { BrandedMapPin } from "@/src/features/navigation/maps/branded-map-pin";
import { brandMapStyle } from "@/src/domain/navigation/brand-map-style";
import { useEffect, useRef, useState } from "react";
import {
  Linking,
  Platform,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { PROVIDER_GOOGLE } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconButton, PrimaryButton } from "@/src/shared/ui/nwc-ui";
import {
  locationService,
  type DeviceLocation,
} from "@/src/infrastructure/device/location-service";
import {
  isInLocalCity,
  LOCAL_AREA_MESSAGE,
} from "@/src/domain/navigation/local-city";

import type { Address } from "@/src/domain/cargo";
import type { LocalLocationPickerProps } from "@/src/features/navigation/maps/local-location-picker";

export function LocalLocationPicker(props: LocalLocationPickerProps) {
  const colors = useNwcColors();
  if (
    Constants.executionEnvironment !== "storeClient" &&
    Constants.expoConfig?.extra?.previewWithoutMaps
  ) {
    return (
      <Modal visible onRequestClose={props.onClose}>
        <View
          style={{
            flex: 1,
            backgroundColor: colors.background,
            justifyContent: "center",
            padding: 24,
            gap: 20,
          }}
        >
          <Text style={{ color: colors.foreground }}>
            Map selection needs the customer Maps key. Close this window to
            return to the address form.
          </Text>
          <PrimaryButton label="Close" onPress={props.onClose} />
        </View>
      </Modal>
    );
  }
  return <ConfiguredLocalLocationPicker {...props} />;
}

function ConfiguredLocalLocationPicker({
  city,
  restrictToCity = true,
  startAtCurrentLocation = false,
  initial,
  target,
  onClose,
  onConfirm,
}: LocalLocationPickerProps) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const moving = useRef(false);
  const requestVersion = useRef(0);
  const [point, setPoint] = useState<DeviceLocation>(
    initial &&
      Number.isFinite(initial.latitude) &&
      Number.isFinite(initial.longitude) &&
      (!restrictToCity || isInLocalCity(initial, city))
      ? { latitude: initial.latitude!, longitude: initial.longitude! }
      : city,
  );
  const [accuracy, setAccuracy] = useState<number>();
  const [address, setAddress] = useState<Address>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const locatingId = useRef(0);
  const [locating, setLocating] = useState(startAtCurrentLocation);
  const [gpsError, setGpsError] = useState("");
  const [settings, setSettings] = useState("");
  const [ready, setReady] = useState(false);
  const manual = useRef(false);
  const interrupt = () => {
    manual.current = true;
    setAccuracy(undefined);
    locatingId.current++;
    setGpsError("");
    setSettings("");
    setLocating(false);
  };
  const centerCurrentLocation = async () => {
    const id = ++locatingId.current;
    setLocating(true);
    setGpsError("");
    setSettings("");
    try {
      const result = await locationService.getCurrentLocation();
      if (id !== locatingId.current) return;
      if (!result.ok) {
        setGpsError(result.message);
        setSettings(
          result.reason === "permission-denied"
            ? "app"
            : result.reason === "not-configured"
              ? "gps"
              : "",
        );
        return;
      }
      const { latitude, longitude } = result.value;
      setAccuracy(result.value.accuracy);
      movePin({ latitude, longitude });
      map.current?.animateCamera(
        { center: { latitude, longitude }, zoom: 17 },
        { duration: 350 },
      );
    } catch {
      if (id === locatingId.current)
        setGpsError("Could not find you. Retry or move the pin.");
    } finally {
      if (id === locatingId.current) setLocating(false);
    }
  };
  useEffect(() => {
    if (ready && startAtCurrentLocation && !manual.current)
      void centerCurrentLocation();
    return () => {
      locatingId.current++;
    };
  }, [ready, startAtCurrentLocation]);
  useEffect(() => {
    let active = true;
    const version = ++requestVersion.current;
    setBusy(true);
    setAddress(undefined);
    setError("");
    const timeout = setTimeout(() => {
      if (active && !moving.current && version === requestVersion.current) {
        active = false;
        setBusy(false);
        setError("Address lookup timed out. Try again.");
      }
    }, 15000);
    const timer = setTimeout(() => {
      void locationService
        .addressForCoordinate(point)
        .then((next) => {
          if (!active || moving.current || version !== requestVersion.current)
            return;
          if (restrictToCity && !isInLocalCity(next, city))
            throw new Error(LOCAL_AREA_MESSAGE);
          setAddress(next);
        })
        .catch((err) => {
          if (active && !moving.current && version === requestVersion.current)
            setError(
              err instanceof Error
                ? err.message
                : "Unable to find this address.",
            );
        })
        .finally(() => {
          clearTimeout(timeout);
          if (active && !moving.current && version === requestVersion.current)
            setBusy(false);
        });
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(timeout);
    };
  }, [point, city.city, city.latitude, city.longitude, retry, restrictToCity]);
  const movePin = (next: DeviceLocation) => {
    moving.current = false;

    setBusy(true);
    setAddress(undefined);
    setPoint({ latitude: next.latitude, longitude: next.longitude });
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.page}>
        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <IconButton
            label="Cancel map selection"
            icon="arrow-left"
            onPress={onClose}
          />
          <Text style={styles.title}>
            {target === "pickup" ? "Pickup location" : "Delivery location"}
          </Text>
        </View>
        <View style={styles.map}>
          <MapView
            key={`map-${mapAttempt}`}
            onMapLoaded={() => setMapLoaded(true)}
            ref={map}
            provider={PROVIDER_GOOGLE}
            customMapStyle={brandMapStyle}
            style={StyleSheet.absoluteFill}
            initialRegion={{
              ...point,
              latitudeDelta: 0.025,
              longitudeDelta: 0.025,
            }}
            onMapReady={() => {
              if (!manual.current)
                map.current?.setCamera({
                  center: {
                    latitude: point.latitude,
                    longitude: point.longitude,
                  },
                  zoom: 15,
                });
              setReady(true);
            }}
            onPanDrag={interrupt}
            onPress={({ nativeEvent: { coordinate } }) => {
              interrupt();
              movePin(coordinate);
              map.current?.animateCamera(
                { center: coordinate },
                { duration: 250 },
              );
            }}
            minZoomLevel={restrictToCity ? 9 : 5}
            toolbarEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            onRegionChange={(_, details) => {
              if (details?.isGesture) interrupt();
              if (!moving.current) {
                moving.current = true;
                requestVersion.current += 1;
                setBusy(true);
                setAddress(undefined);
                setError("");
              }
            }}
            onRegionChangeComplete={movePin}
          />
          <MapLoadingOverlay
            key={`overlay-${mapAttempt}`}
            ready={mapLoaded}
            onRetry={() => {
              setMapLoaded(false);
              setMapAttempt((n) => n + 1);
            }}
          />
          <View pointerEvents="none" style={styles.centerPin}>
            <BrandedMapPin />
          </View>
          <View style={styles.controls}>
            <IconButton
              label="Zoom in"
              icon="plus"
              onPress={() => {
                void map.current?.getCamera().then((camera) =>
                  map.current?.animateCamera({
                    zoom: Math.min(20, (camera.zoom ?? 14) + 1),
                  }),
                );
              }}
            />
            <IconButton
              label="Zoom out"
              icon="minus"
              onPress={() => {
                void map.current?.getCamera().then((camera) =>
                  map.current?.animateCamera({
                    zoom: Math.max(
                      restrictToCity ? 9 : 5,
                      (camera.zoom ?? 14) - 1,
                    ),
                  }),
                );
              }}
            />
            <IconButton
              label="Return to my location"
              icon="crosshairs-gps"
              onPress={() => void centerCurrentLocation()}
            />
          </View>
        </View>
        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
        >
          <TouchableOpacity
            accessibilityRole="button"
            disabled={locating}
            onPress={() => void centerCurrentLocation()}
            style={{
              minHeight: 46,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 9,
              borderRadius: 24,
              backgroundColor: nwcColors.surfaceRaised,
            }}
          >
            <AppIcon
              name="crosshairs-gps"
              color={nwcColors.foreground}
              size={21}
            />
            <Text
              accessibilityLiveRegion="polite"
              style={{
                color: nwcColors.foreground,
                fontFamily: "Poppins_600SemiBold",
              }}
            >
              {locating ? "Finding your location..." : "Use my location"}
            </Text>
          </TouchableOpacity>
          {gpsError ? (
            <Text accessibilityRole="alert" style={{ color: nwcColors.error }}>
              {gpsError}
            </Text>
          ) : (
            <Text style={styles.hint}>
              {accuracy && accuracy > 50
                ? "Approximate location. Adjust the pin."
                : "Tap or drag the map to adjust the pin."}
            </Text>
          )}
          {!!settings && (
            <TouchableOpacity
              accessibilityRole="button"
              style={{ minHeight: 44, justifyContent: "center" }}
              onPress={() =>
                void (
                  settings === "gps" && Platform.OS === "android"
                    ? Linking.sendIntent(
                        "android.settings.LOCATION_SOURCE_SETTINGS",
                      )
                    : Linking.openSettings()
                ).catch(() =>
                  setGpsError("Open location settings on your phone."),
                )
              }
            >
              <Text style={styles.address}>Open settings</Text>
            </TouchableOpacity>
          )}
          {(busy && !gpsError) || locating ? (
            <SkeletonGroup label="Finding selected address">
              <Skeleton style={{ height: 26, width: "85%" }} />
            </SkeletonGroup>
          ) : (
            <Text accessibilityLiveRegion="polite" style={styles.address}>
              {gpsError
                ? "Move the pin or retry location"
                : error || address?.detail}
            </Text>
          )}
          <PrimaryButton
            label={
              gpsError
                ? "Retry location"
                : error
                  ? "Retry address lookup"
                  : target === "pickup"
                    ? "Confirm pickup"
                    : "Confirm destination"
            }
            disabled={locating || (!gpsError && (busy || (!error && !address)))}
            onPress={() => {
              if (gpsError) void centerCurrentLocation();
              else if (error) setRetry((v) => v + 1);
              else if (address) onConfirm(address);
            }}
          />
        </View>
      </View>
    </Modal>
  );
}
const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: nwcColors.surface },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 16,
    },
    title: {
      fontSize: 23,
      fontFamily: "Poppins_700Bold",
      color: nwcColors.foreground,
    },
    map: { flex: 1 },
    centerPin: {
      position: "absolute",
      left: "50%",
      top: "50%",
      marginLeft: -26,
      marginTop: -59,
    },
    controls: { position: "absolute", right: 16, top: 16, gap: 8 },
    footer: {
      padding: 20,
      gap: 8,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      backgroundColor: nwcColors.surface,
    },
    hint: { color: nwcColors.muted, fontSize: 14 },
    address: {
      lineHeight: 26,
      fontSize: 17,
      color: nwcColors.foreground,
      fontFamily: "Poppins_600SemiBold",
    },
  });
