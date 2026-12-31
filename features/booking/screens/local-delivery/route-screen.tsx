import { minimumTouchTarget } from "@/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { LocalLocationPicker } from "@/ui/maps/local-location-picker";
import { type LocalCity } from "@/lib/maps/local-city";
import {
  fallbackLocalDeliveryCity,
  isWithinLocalDeliveryCity,
  routeAddressRestrictionMessage,
  savedPlaceAddressForLocalDelivery,
  typedLocalAddress,
} from "@/lib/booking-route-address";
import { locationService } from "@/lib/services/device/location-service";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
  useWindowDimensions,
} from "react-native";
import { router, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RouteEntryCard } from "@/features/booking/components/route-entry-card";
import { LocalDeliveryMapBackdrop } from "@/ui/maps/local-delivery-map-backdrop";
import { AppIcon } from "@/ui/app-icon";
import { IconButton, PrimaryButton, Screen } from "@/ui/nwc-ui";
import { useAppToast } from "@/ui/app-toast";
import { isRouteReady } from "@/lib/booking-progress";
import { estimateBookingQuote } from "@/lib/booking-pricing";
import { errorReporter } from "@/lib/services/observability/error-reporter";
import {
  getLocalDeliveryRouteSheetState,
  type LocalDeliveryRouteTarget,
} from "@/lib/local-delivery-route-sheet";
import { useBookingDrawerSnap } from "@/lib/use-cases/use-booking-drawer-snap";

import { routeSuggestionToAddress } from "@/lib/route-autocomplete";
import { useBookingDraft } from "@/stores/booking-draft";
import { useAddressBook } from "@/lib/use-cases/use-address-book";
import type { BookingQuote, LocalDeliveryVehicle } from "@/types/cargo";

export default function LocalDeliveryRouteScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { localDraft, updateLocalDraft, setBookingStep } = useBookingDraft();
  const toast = useAppToast();
  const currentDraft = useRef({ localDraft, updateLocalDraft });
  currentDraft.current = { localDraft, updateLocalDraft };
  const { savedPlaces } = useAddressBook();
  const [activeTarget, setActiveTarget] =
    useState<LocalDeliveryRouteTarget | null>(null);

  const [adjustingTarget, setAdjustingTarget] = useState<
    "pickup" | "destination" | null
  >(null);

  const [quoteError, setQuoteError] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteRequestVersion, setQuoteRequestVersion] = useState(0);
  const [localCity, setLocalCity] = useState<LocalCity>(
    fallbackLocalDeliveryCity,
  );
  const [locationVersion, setLocationVersion] = useState(0);
  const [locating, setLocating] = useState(true);
  const [locationError, setLocationError] = useState("");
  useEffect(() => {
    let active = true;
    setLocating(true);
    setLocationError("");
    const timeout = setTimeout(() => {
      active = false;
      setLocating(false);
      setLocalCity(fallbackLocalDeliveryCity);
      setLocationError("Location is taking too long. Check GPS and try again.");
    }, 20000);
    void locationService
      .getCurrentAddress()
      .then((address) => {
        if (!active) return;
        setLocalCity({
          city: address.city,
          cityDistrict: address.cityDistrict,
          latitude: address.latitude,
          longitude: address.longitude,
        });
        const { localDraft: draft, updateLocalDraft: update } =
          currentDraft.current;
        if (!draft.pickup) update({ pickup: address, quote: undefined });
        setLocationError("");
      })
      .catch((error) => {
        if (active) {
          setLocalCity(fallbackLocalDeliveryCity);
          setLocationError(
            error instanceof Error
              ? error.message
              : "Unable to find your location. Please try again.",
          );
        }
      })
      .finally(() => {
        clearTimeout(timeout);
        if (active) setLocating(false);
      });
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [locationVersion]);
  const routeReady =
    isRouteReady(localDraft) &&
    [localDraft.pickup, localDraft.destination].every((point) =>
      isWithinLocalDeliveryCity(point, localCity),
    );
  const vehicle = localDraft.vehicle ?? "scooter";
  const quote = localDraft.quote ?? null;
  const sheetState = getLocalDeliveryRouteSheetState(
    activeTarget,
    height - insets.top,
    Boolean(adjustingTarget),
  );
  const {
    expanded,
    setExpanded,
    sheetHeight,
    drawerTransform,
    panHandlers,
    toggleExpanded,
  } = useBookingDrawerSnap(height, insets.top, sheetState.height);
  useEffect(() => {
    if (
      Platform.OS === "android" &&
      UIManager.setLayoutAnimationEnabledExperimental
    )
      UIManager.setLayoutAnimationEnabledExperimental(true);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  }, [sheetHeight]);
  useEffect(() => {
    let active = true;
    const { localDraft, updateLocalDraft } = currentDraft.current;
    if (!routeReady) {
      setQuoteError("");
      setQuoteLoading(false);
      if (localDraft.quote) updateLocalDraft({ quote: undefined });
      return () => {
        active = false;
      };
    }
    setQuoteError("");
    setQuoteLoading(true);
    if (localDraft.quote) updateLocalDraft({ quote: undefined });
    void estimateBookingQuote("local", localDraft)
      .then((nextQuote) => {
        if (active && nextQuote) updateLocalDraft({ quote: nextQuote });
      })
      .catch((error) => {
        if (!active) return;
        updateLocalDraft({ quote: undefined });
        const message =
          error instanceof Error
            ? error.message
            : "We could not load a server quote. Check your connection and try again.";
        setQuoteError(message);
        toast.error(message);
        errorReporter.capture(error, {
          workflow: "local_booking_quote",
          service: "local",
          endpoint: "/api/v1/bookings/quote",
        });
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    routeReady,
    vehicle,
    localDraft.pickup?.latitude,
    localDraft.pickup?.longitude,
    localDraft.pickup?.area,
    localDraft.destination?.latitude,
    localDraft.destination?.longitude,
    localDraft.destination?.area,
    quoteRequestVersion,
    toast,
  ]);
  const applySaved = (
    place: (typeof savedPlaces)[number],
    key: "pickup" | "destination",
  ) => {
    const address = savedPlaceAddressForLocalDelivery(
      place,
      localCity ?? fallbackLocalDeliveryCity,
    );
    if (!address) {
      toast.error(
        `This saved place must identify an address within ${localCity?.city ?? fallbackLocalDeliveryCity.city}.`,
      );
      return;
    }
    updateLocalDraft({ [key]: address, quote: undefined });
  };
  const continueBooking = () => {
    if (quote?.expiresAt && Date.parse(quote.expiresAt) <= Date.now()) {
      setQuoteRequestVersion((version) => version + 1);
      toast.info(
        "Refreshing your expired price. Review the updated amount before continuing.",
      );
      return;
    }
    setBookingStep("parcel");
    router.push("/local-delivery/parcel" as Href);
  };
  const openPinAdjustment = (target: "pickup" | "destination") => {
    setActiveTarget(null);

    setAdjustingTarget(target);
    setExpanded(false);
  };
  const isEditing = Boolean(activeTarget);
  const sheetTitle = isEditing
    ? "Where should we look?"
    : adjustingTarget
      ? `Adjust ${adjustingTarget} pin`
      : "Set your route";
  const sheetDetail =
    (locationError
      ? `Location unavailable. Enter a typed address in ${localCity?.city ?? fallbackLocalDeliveryCity.city}, or use the map.`
      : locating
        ? "Finding your location… You can still enter a typed address."
        : "") ||
    (localCity &&
    [localDraft.pickup, localDraft.destination].some(
      (point) => point && !isWithinLocalDeliveryCity(point, localCity),
    )
      ? `Select map locations within ${localCity.city} for pickup and delivery.`
      : "") ||
    quoteError ||
    (isEditing
      ? "Search in your city or choose a location on the map."
      : adjustingTarget
        ? "Use the controls to nudge the map pin, then confirm its position."
        : localCity
          ? `Pickup and delivery within ${localCity.city}. GPS is optional; you can type an address.`
          : `Enter a typed address in ${fallbackLocalDeliveryCity.city} to start.`);

  return (
    <Screen>
      {adjustingTarget ? (
        <LocalLocationPicker
          city={localCity ?? fallbackLocalDeliveryCity}
          startAtCurrentLocation
          target={adjustingTarget}
          initial={localDraft[adjustingTarget]}
          onClose={() => setAdjustingTarget(null)}
          onConfirm={(address) => {
            const restriction = routeAddressRestrictionMessage(
              "local",
              adjustingTarget === "pickup" ? "from" : "to",
              address,
              localCity,
            );
            if (restriction) {
              toast.error(restriction);
              return;
            }
            updateLocalDraft({ [adjustingTarget]: address, quote: undefined });
            setAdjustingTarget(null);
          }}
          onTypedAddress={(value) => {
            const city = localCity ?? fallbackLocalDeliveryCity;
            const address = typedLocalAddress(value, city);
            if (!address || !isWithinLocalDeliveryCity(address, city)) {
              toast.error(
                `Enter an address in ${city.city}; use City-to-City for another city.`,
              );
              return false;
            }
            updateLocalDraft({ [adjustingTarget]: address, quote: undefined });
            setAdjustingTarget(null);
            return true;
          }}
        />
      ) : null}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.page}
      >
        <LocalDeliveryMapBackdrop
          pickup={localDraft.pickup}
          destination={localDraft.destination}
          adjustingTarget={adjustingTarget}
          routeReady={routeReady}
        />
        <View style={styles.topBar}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <View style={styles.topPill}>
            <View style={styles.topPillDot} />
            <Text style={styles.topPillText}>Local Delivery</Text>
          </View>
          <View style={{ width: 44 }} />
        </View>
        <View style={[styles.sheet, { height: sheetHeight }, drawerTransform]}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${expanded ? "Collapse" : "Expand"} local delivery drawer`}
            accessibilityHint="You can also drag this handle"
            onPress={toggleExpanded}
            {...panHandlers}
            style={[styles.handleArea, minimumTouchTarget]}
          >
            <View style={styles.grabber} />
          </TouchableOpacity>
          <ScrollView
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.sheetContent,
              { paddingBottom: Math.max(insets.bottom, 18) + 10 },
            ]}
          >
            <View>
              <Text style={styles.title}>{sheetTitle}</Text>
              <Text style={styles.detail}>{sheetDetail}</Text>
            </View>
            {
              <>
                {locationError ? (
                  <PrimaryButton
                    label="Retry current location"
                    icon="crosshairs-gps"
                    loading={locating}
                    onPress={() => setLocationVersion((v) => v + 1)}
                  />
                ) : null}
                <RouteEntryCard
                  scope="local"
                  localCity={localCity}
                  from={{
                    value: localDraft.pickup?.detail ?? "",
                    detail: localDraft.pickup?.area ?? "",
                  }}
                  to={{
                    value: localDraft.destination?.detail ?? "",
                    detail: localDraft.destination?.area ?? "",
                  }}
                  onSuggestionSelect={(target, suggestion) =>
                    updateLocalDraft({
                      [target === "from" ? "pickup" : "destination"]:
                        routeSuggestionToAddress(suggestion),
                      quote: undefined,
                    })
                  }
                  onTypedAddressSelect={(target, value) => {
                    const city = localCity ?? fallbackLocalDeliveryCity;
                    const address = typedLocalAddress(value, city);
                    if (!address) {
                      toast.error(
                        `Enter an address within ${city.city}. Use City-to-City for another city.`,
                      );
                      return false;
                    }
                    if (!isWithinLocalDeliveryCity(address, city)) {
                      toast.error(`Enter a typed address within ${city.city}.`);
                      return false;
                    }
                    updateLocalDraft({
                      [target === "from" ? "pickup" : "destination"]: address,
                      quote: undefined,
                    });
                    return true;
                  }}
                  onActiveTargetChange={(target) => {
                    setActiveTarget(target);
                    setExpanded(Boolean(target));
                    if (target) setAdjustingTarget(null);
                  }}
                  onManualEntryPress={(target) =>
                    openPinAdjustment(
                      target === "from" ? "pickup" : "destination",
                    )
                  }
                  manualEntryLabel="Use map"
                  accessibilityHint="Search nearby local pickup and destination locations"
                />
                {isEditing ? null : (
                  <>
                    <RoutePreview
                      quote={quote}
                      vehicle={vehicle}
                      onSelectVehicle={(nextVehicle) =>
                        updateLocalDraft({ vehicle: nextVehicle })
                      }
                      onAdjustPickup={() => openPinAdjustment("pickup")}
                      onAdjustDestination={() =>
                        openPinAdjustment("destination")
                      }
                    />
                    {savedPlaces.length > 0 ? (
                      <View style={styles.savedLine}>
                        <Text style={styles.savedTitle}>Saved places</Text>
                        <View style={styles.savedChips}>
                          {savedPlaces.slice(0, 3).map((place) => (
                            <TouchableOpacity
                              key={place.id}
                              accessibilityRole="button"
                              accessibilityLabel={`Use ${place.label} as ${localDraft.pickup ? "destination" : "pickup"}`}
                              onPress={() =>
                                applySaved(
                                  place,
                                  localDraft.pickup ? "destination" : "pickup",
                                )
                              }
                              style={[styles.savedChip, minimumTouchTarget]}
                            >
                              <Text style={styles.savedChipText}>
                                {place.label}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    ) : null}
                    <PrimaryButton
                      label={
                        routeReady
                          ? quote
                            ? "Continue to parcel"
                            : quoteError
                              ? "Retry price"
                              : "Get price"
                          : "Add pickup and destination"
                      }
                      icon="arrow-right"
                      loading={quoteLoading}
                      disabled={!routeReady || quoteLoading}
                      onPress={
                        quote
                          ? continueBooking
                          : () =>
                              setQuoteRequestVersion((version) => version + 1)
                      }
                    />
                  </>
                )}
              </>
            }
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function RoutePreview({
  quote,
  vehicle,
  onSelectVehicle,
  onAdjustPickup,
  onAdjustDestination,
}: {
  quote: BookingQuote | null;
  vehicle: LocalDeliveryVehicle;
  onSelectVehicle: (vehicle: LocalDeliveryVehicle) => void;
  onAdjustPickup: () => void;
  onAdjustDestination: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  if (!quote) return null;
  const distance = quote.distanceKm
    ? `${quote.distanceKm} km`
    : "Distance pending";
  const eta = quote.estimatedDurationMinutes
    ? `${quote.estimatedDurationMinutes} min`
    : quote.source === "server"
      ? "Server quote"
      : "Dev fallback";
  return (
    <View style={styles.routePreview}>
      <View style={styles.routePreviewTop}>
        <View style={styles.quoteIcon}>
          <AppIcon name="bike-fast" size={20} color={nwcColors.primaryInk} />
        </View>
        <View style={styles.quoteCopy}>
          <Text style={styles.quoteLabel}>Local delivery estimate</Text>
          <Text style={styles.quoteMeta}>
            {distance} · {eta}
          </Text>
        </View>
        <Text style={styles.quotePrice}>{quote.formattedTotal}</Text>
      </View>
      <View style={styles.vehicleChoices}>
        {(["scooter", "small_van", "cargo_van"] as LocalDeliveryVehicle[]).map(
          (choice) => (
            <TouchableOpacity
              key={choice}
              accessibilityRole="button"
              accessibilityState={{ selected: vehicle === choice }}
              accessibilityLabel={`Choose ${vehicleLabels[choice]}`}
              onPress={() => onSelectVehicle(choice)}
              style={[
                [
                  styles.vehicleChoice,
                  vehicle === choice && styles.vehicleChoiceActive,
                ],
                minimumTouchTarget,
              ]}
            >
              <AppIcon
                name={
                  choice === "scooter"
                    ? "bike-fast"
                    : choice === "small_van"
                      ? "van-utility"
                      : "truck-outline"
                }
                size={17}
                color={
                  vehicle === choice ? nwcColors.primaryInk : nwcColors.info
                }
              />
              <Text
                style={[
                  styles.vehicleName,
                  vehicle === choice && styles.vehicleNameActive,
                ]}
              >
                {vehicleLabels[choice]}
              </Text>
            </TouchableOpacity>
          ),
        )}
      </View>
      <Text style={styles.capacityText}>{vehicleCapacity[vehicle]}</Text>
      <View style={styles.routePreviewFooter}>
        <Text style={styles.quoteArrival}>
          {quote.expiresAt
            ? `Valid until ${new Date(quote.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
            : "Final price is confirmed by Newworld Cargo before payment."}
        </Text>
        <View style={styles.pinLinks}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Adjust pickup pin"
            onPress={onAdjustPickup}
            style={[styles.adjustLink, minimumTouchTarget]}
          >
            <AppIcon name="crosshairs-gps" size={16} color={nwcColors.info} />
            <Text style={styles.adjustLinkText}>Pickup</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Adjust destination pin"
            onPress={onAdjustDestination}
            style={[styles.adjustLink, minimumTouchTarget]}
          >
            <AppIcon
              name="map-marker-radius-outline"
              size={16}
              color={nwcColors.info}
            />
            <Text style={styles.adjustLinkText}>Destination</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: nwcColors.background },
    topBar: {
      position: "absolute",
      zIndex: 3,
      top: 14,
      left: 18,
      right: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    topPill: {
      minHeight: 40,
      paddingHorizontal: 13,
      borderRadius: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      backgroundColor: "rgba(255,255,255,0.95)",
    },
    topPillDot: {
      height: 8,
      width: 8,
      borderRadius: 4,
      backgroundColor: nwcColors.primary,
    },
    topPillText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    sheet: {
      position: "absolute",
      zIndex: 5,
      left: 0,
      right: 0,
      bottom: 0,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      overflow: "hidden",
      backgroundColor: nwcColors.background,
      shadowColor: nwcColors.brandNavy,
      shadowOffset: { width: 0, height: -7 },
      shadowOpacity: 0.06,
      shadowRadius: 18,
      elevation: 2,
    },
    handleArea: {
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    grabber: {
      alignSelf: "center",
      width: 43,
      height: 5,
      borderRadius: 3,
      backgroundColor: nwcColors.tintC5D1D6,
    },
    sheetContent: { flexGrow: 1, paddingHorizontal: 20, gap: 14 },
    overline: {
      color: nwcColors.info,
      fontSize: 11,
      lineHeight: 15,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      fontFamily: "Poppins_600SemiBold",
    },
    title: {
      color: nwcColors.foreground,
      fontSize: 25,
      lineHeight: 31,
      fontFamily: "Poppins_600SemiBold",
      marginTop: 1,
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
      marginTop: 2,
    },
    routePreview: {
      gap: 9,
      padding: 13,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceRaised,
    },
    routePreviewTop: { flexDirection: "row", alignItems: "center", gap: 9 },
    quoteIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    quoteCopy: { flex: 1 },
    quoteLabel: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
    },
    quoteMeta: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
    },
    quotePrice: {
      color: nwcColors.foreground,
      fontSize: 19,
      lineHeight: 25,
      fontFamily: "Poppins_600SemiBold",
    },
    vehicleChoices: { flexDirection: "row", gap: 6 },
    vehicleChoice: {
      flex: 1,
      minHeight: 55,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },
    vehicleChoiceActive: {
      borderColor: nwcColors.primary,
      backgroundColor: nwcColors.surfaceRaised,
    },
    vehicleName: {
      color: nwcColors.info,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    vehicleNameActive: { color: nwcColors.primaryInk },
    capacityText: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
    routePreviewFooter: {
      paddingTop: 9,
      borderTopWidth: 1,
      borderTopColor: nwcColors.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    quoteArrival: {
      flex: 1,
      color: nwcColors.info,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    pinLinks: { flexDirection: "row", gap: 5 },
    adjustLink: {
      minHeight: 32,
      borderRadius: 10,
      paddingHorizontal: 8,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 4,
      backgroundColor: nwcColors.surfaceElevated,
    },
    adjustLinkText: {
      color: nwcColors.info,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
    manualToggle: {
      minHeight: 42,
      borderRadius: 14,
      paddingHorizontal: 12,
      backgroundColor: nwcColors.surfaceRaised,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    manualToggleText: {
      flex: 1,
      color: nwcColors.info,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    manualArea: { gap: 11 },
    savedLine: { gap: 8 },
    savedTitle: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    savedChips: { minHeight: 44, flexDirection: "row", gap: 7 },
    savedChip: {
      minHeight: 44,
      borderRadius: 12,
      paddingHorizontal: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surface,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    savedChipText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
    pinPanel: { gap: 12 },
    pinHint: {
      minHeight: 43,
      paddingHorizontal: 11,
      borderRadius: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: nwcColors.surfaceRaised,
    },
    pinHintText: {
      flex: 1,
      color: nwcColors.info,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_700Bold",
    },
    nudgeGrid: { alignItems: "center", gap: 7 },
    nudgeMiddle: { flexDirection: "row", gap: 7 },
    nudgeButton: {
      width: 44,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
      backgroundColor: nwcColors.surfaceElevated,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    nudgeButtonActive: {
      minHeight: 44,
      borderColor: nwcColors.primary,
      backgroundColor: nwcColors.surfaceRaised,
    },
  });

const vehicleLabels: Record<LocalDeliveryVehicle, string> = {
  scooter: "Bike",
  small_van: "Small van",
  cargo_van: "Cargo van",
};
const vehicleCapacity: Record<LocalDeliveryVehicle, string> = {
  scooter: "Up to 8 kg",
  small_van: "Up to 50 kg",
  cargo_van: "Up to 300 kg",
};
