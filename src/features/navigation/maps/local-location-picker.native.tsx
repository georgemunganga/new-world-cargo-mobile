import { LoadingRing } from "@/src/shared/ui/screen-loader";
import { ConnectionNotice } from "@/src/shared/ui/connection-notice";
import { AppIcon } from "@/src/shared/ui/app-icon";
import Constants from "expo-constants";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { MapLoadingOverlay } from "@/src/features/navigation/maps/map-loading-overlay";
import { Skeleton, SkeletonGroup } from "@/src/shared/ui/skeleton";
import {
  googleRoadPreview,
  type MapCoordinate,
} from "@/src/infrastructure/maps/google-routes-service";
import { useAddressBook } from "@/src/features/account/hooks/use-address-book";
import { bookingRouteReady } from "@/src/domain/booking/booking-validation";
import { estimateBookingQuote } from "@/src/infrastructure/laravel/booking-pricing";
import { localEstimateLabel } from "@/src/features/booking/local-estimate";
import { Animated, ActivityIndicator, Alert } from "react-native";
import { brandMapStyle } from "@/src/domain/navigation/brand-map-style";
import { useEffect, useRef, useState } from "react";
import {
  Linking,
  Platform,
  TouchableOpacity,
  Modal,
  StyleSheet,
  View,
} from "react-native";
import { sectionHeadingFont, Text } from "@/src/shared/ui/typography";
import MapView, { Polyline, PROVIDER_GOOGLE } from "react-native-maps";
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
        <ConnectionNotice />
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
  otherStop,
  localDraft,
  addressBook,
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
  const { savedPlaces, saveDirectoryItem } = useAddressBook();
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const panel = useRef(new Animated.Value(0)).current;
  const [route, setRoute] = useState<MapCoordinate[]>([]);
  const [minutes, setMinutes] = useState<number>();
  const [price, setPrice] = useState<string>();
  const pickup = target === "pickup";
  const pending = busy || locating;
  const selected = !pending && !gpsError && !error ? address : undefined;
  const sameStop =
    !!selected &&
    otherStop?.latitude != null &&
    otherStop.longitude != null &&
    Math.abs(selected.latitude! - otherStop.latitude) < 0.00001 &&
    Math.abs(selected.longitude! - otherStop.longitude) < 0.00001;
  const saved =
    selected &&
    savedPlaces.some(
      (place) =>
        place.latitude != null &&
        place.longitude != null &&
        Math.abs(place.latitude - selected.latitude!) < 0.00005 &&
        Math.abs(place.longitude - selected.longitude!) < 0.00005,
    );
  const bookmark = () => {
    if (!selected || saving || saved) return;
    Alert.alert("Save this place?", selected.detail, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Save",
        onPress: async () => {
          setSaving(true);
          try {
            await saveDirectoryItem("places", {
              label: selected.detail.slice(0, 60),
              detail: selected.detail,
              area: selected.area,
              city: selected.city,
              country: "Zambia",
              latitude: selected.latitude,
              longitude: selected.longitude,
            });
          } catch {
            Alert.alert(
              "Could not save this place",
              "Try again or save it from your address book.",
            );
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };
  useEffect(() => {
    Animated.timing(panel, {
      toValue: dragging ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [dragging, panel]);
  useEffect(() => {
    setRoute([]);
    setMinutes(undefined);
    setPrice(undefined);
    if (!selected || otherStop?.latitude == null || otherStop.longitude == null)
      return;
    const here = {
      latitude: selected.latitude!,
      longitude: selected.longitude!,
    };
    const there = {
      latitude: otherStop.latitude,
      longitude: otherStop.longitude,
    };
    if (
      Math.abs(here.latitude - there.latitude) < 0.00005 &&
      Math.abs(here.longitude - there.longitude) < 0.00005
    )
      return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void googleRoadPreview(
        pickup ? here : there,
        pickup ? there : here,
        controller.signal,
      )
        .then((result) => {
          if (!controller.signal.aborted) {
            setRoute(result.coordinates);
            if (!localDraft) setMinutes(result.minutes);
          }
        })
        .catch(() => {});
    }, 300);
    const quoteTimer = setTimeout(() => {
      if (!localDraft) return;
      const candidate = { ...localDraft, [target]: selected, quote: undefined };
      if (!bookingRouteReady("local", candidate)) return;
      void estimateBookingQuote("local", candidate)
        .then((quote) => {
          if (controller.signal.aborted || quote?.source !== "server") return;
          setMinutes(quote.estimatedDurationMinutes);
          setPrice(
            localEstimateLabel(quote) ??
              (quote.total > 0 ? quote.formattedTotal : undefined),
          );
        })
        .catch(() => {});
    }, 900);
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearTimeout(quoteTimer);
    };
  }, [
    selected,
    otherStop?.latitude,
    otherStop?.longitude,
    target,
    localDraft,
    pickup,
  ]);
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
    setDragging(false);
    moving.current = false;

    setBusy(true);
    setAddress(undefined);
    setPoint({ latitude: next.latitude, longitude: next.longitude });
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.page}>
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
            onPanDrag={() => {
              interrupt();
              setDragging(true);
            }}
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
              if (details?.isGesture) {
                interrupt();
                setDragging(true);
              }
              if (!moving.current) {
                moving.current = true;
                requestVersion.current += 1;
                setBusy(true);
                setAddress(undefined);
                setError("");
              }
            }}
            onRegionChangeComplete={movePin}
          >
            {!!selected && route.length > 1 && (
              <Polyline
                coordinates={route}
                strokeColor={nwcColors.brandNavy}
                strokeWidth={5}
              />
            )}
            {!!selected && route.length > 1 && (
              <Polyline
                coordinates={route}
                strokeColor={nwcColors.primary}
                strokeWidth={3}
              />
            )}
          </MapView>
          <MapLoadingOverlay
            key={`overlay-${mapAttempt}`}
            ready={mapLoaded}
            onRetry={() => {
              setMapLoaded(false);
              setMapAttempt((n) => n + 1);
            }}
          />
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: insets.top + 12,
              alignSelf: "center",
              backgroundColor: nwcColors.surface,
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 20,
            }}
          >
            <Text
              style={{
                color: nwcColors.foreground,
                fontFamily: "Poppins_500Medium",
                fontSize: 13,
              }}
            >
              {locating
                ? "Finding your location..."
                : dragging
                  ? "Release to set the pin"
                  : "Swipe to move the map"}
            </Text>
          </View>
          <View pointerEvents="none" style={styles.centerPin}>
            <Animated.View
              style={{
                alignItems: "center",
                transform: [
                  {
                    translateY: panel.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -10],
                    }),
                  },
                ],
              }}
            >
              <View style={styles.badge}>
                <View style={styles.pinIcon}>
                  {pending ? (
                    <ActivityIndicator
                      color={nwcColors.brandNavy}
                      size="small"
                    />
                  ) : (
                    <AppIcon
                      name={
                        pickup ? "package-variant-closed" : "flag-checkered"
                      }
                      color={nwcColors.brandNavy}
                    />
                  )}
                </View>
                {!!selected && (!!price || !!minutes) && (
                  <View style={{ paddingHorizontal: 9 }}>
                    {!!price && <Text style={styles.price}>{price}</Text>}
                    {!!minutes && (
                      <Text
                        style={{ color: nwcColors.foreground, fontSize: 12 }}
                      >
                        {minutes} {localDraft ? "min est." : "min drive"}
                      </Text>
                    )}
                  </View>
                )}
              </View>
              <View
                style={{
                  width: 3,
                  height: 20,
                  backgroundColor: nwcColors.brandNavy,
                }}
              />
            </Animated.View>
            <View
              style={{
                width: 12,
                height: 12,
                borderWidth: 3,
                borderColor: nwcColors.brandNavy,
                borderRadius: 6,
                backgroundColor: nwcColors.primary,
                marginBottom: -6,
              }}
            />
          </View>
        </View>
        <Animated.View
          pointerEvents="box-none"
          style={{
            paddingTop: 60,
            marginTop: -60,
            transform: [
              {
                translateY: panel.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 68],
                }),
              },
            ],
          }}
        >
          <View style={styles.controls} pointerEvents="box-none">
            <IconButton
              label="Back to addresses"
              icon="arrow-left"
              onPress={onClose}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Use my location"
              disabled={locating}
              onPress={() => void centerCurrentLocation()}
              style={styles.gps}
            >
              {locating ? (
                <LoadingRing size={22} label="Finding your location" />
              ) : (
                <AppIcon
                  name="navigation"
                  size={23}
                  color={nwcColors.foreground}
                />
              )}
            </TouchableOpacity>
          </View>
          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <Text style={styles.title}>
              {addressBook
                ? "Save location"
                : pickup
                  ? "Pickup address"
                  : "Destination address"}
            </Text>
            <View style={styles.row}>
              <AppIcon
                name={pickup ? "package-variant-closed" : "flag-checkered"}
                color={nwcColors.foreground}
                size={21}
              />
              <View style={{ flex: 1 }}>
                {sameStop ? (
                  <Text
                    accessibilityRole="alert"
                    style={{ color: nwcColors.foreground }}
                  >
                    Move the pin so pickup and destination are different.
                  </Text>
                ) : gpsError || error ? (
                  <Text
                    accessibilityRole="alert"
                    style={{ color: nwcColors.error }}
                  >
                    {gpsError || error}
                  </Text>
                ) : pending ? (
                  <SkeletonGroup label="Finding selected address">
                    <Skeleton style={{ height: 15, width: "65%" }} />
                    <Skeleton style={{ height: 11, width: "40%" }} />
                  </SkeletonGroup>
                ) : (
                  <>
                    <Text
                      numberOfLines={2}
                      accessibilityLiveRegion="polite"
                      style={styles.address}
                    >
                      {address?.detail}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 13, color: nwcColors.muted }}
                    >
                      {accuracy && accuracy > 50
                        ? "Approximate location \u00b7 Adjust pin"
                        : [address?.area, address?.city]
                            .filter(
                              (part, index, list) =>
                                part && list.indexOf(part) === index,
                            )
                            .join(", ")}
                    </Text>
                  </>
                )}
              </View>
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
                  <Text style={styles.address}>Settings</Text>
                </TouchableOpacity>
              )}
            </View>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label={
                    gpsError
                      ? "Retry location"
                      : error
                        ? "Retry address lookup"
                        : "Done"
                  }
                  disabled={
                    sameStop ||
                    dragging ||
                    locating ||
                    (!gpsError && (busy || (!error && !address)))
                  }
                  onPress={() => {
                    if (gpsError) void centerCurrentLocation();
                    else if (error) setRetry((v) => v + 1);
                    else if (selected && !sameStop) onConfirm(selected);
                  }}
                />
              </View>
              {!addressBook && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={saved ? "Place saved" : "Save place"}
                  disabled={!selected || saving || saved}
                  onPress={bookmark}
                  style={[
                    styles.gps,
                    {
                      height: 54,
                      width: 54,
                      borderRadius: 22,
                      elevation: 0,
                      backgroundColor: nwcColors.surfaceRaised,
                    },
                  ]}
                >
                  {saving ? (
                    <LoadingRing size={22} label="Saving place" />
                  ) : (
                    <AppIcon
                      name={saved ? "bookmark" : "bookmark-outline"}
                      color={selected ? nwcColors.foreground : nwcColors.muted}
                    />
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Animated.View>
      </View>
      <ConnectionNotice />
    </Modal>
  );
}
const createThemedStyles_styles = (c: NwcPalette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: c.surface, overflow: "hidden" },
    map: { flex: 1, marginBottom: -92 },
    centerPin: {
      position: "absolute",
      bottom: "50%",
      left: 0,
      right: 0,
      alignItems: "center",
    },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 17,
      padding: 3,
      elevation: 6,
    },
    pinIcon: {
      height: 41,
      width: 41,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
    },
    price: {
      color: c.foreground,
      fontFamily: "Poppins_600SemiBold",
      fontSize: 13,
    },
    controls: {
      position: "absolute",
      top: 0,
      left: 14,
      right: 14,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    gps: {
      backgroundColor: c.surface,
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      elevation: 4,
    },
    footer: {
      paddingHorizontal: 18,
      paddingTop: 15,
      gap: 8,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      backgroundColor: c.surface,
    },
    title: { fontSize: 20, color: c.foreground, fontFamily: sectionHeadingFont },
    row: {
      minHeight: 59,
      paddingVertical: 5,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    address: {
      fontFamily: "Poppins_500Medium",
      fontSize: 15,
      color: c.foreground,
    },
  });
