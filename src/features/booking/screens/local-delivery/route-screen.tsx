import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { validBookingContact } from "@/src/domain/booking/booking-validation";
import { useIsFocused } from "@react-navigation/native";
import { vehicleLabels } from "../../local-vehicle";
import { localEstimateLabel } from "../../local-estimate";
import { localStopLabel } from "@/src/features/booking/local-stop-label";
import { MobileApiError } from "@/src/infrastructure/api/errors";
import { bookingRouteReady } from "@/src/domain/booking/booking-validation";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { LocalLocationPicker } from "@/src/features/navigation/maps/local-location-picker";
import {
  cityForPoint,
  isInLocalCity,
  type LocalCity,
} from "@/src/domain/navigation/local-city";
import { locationService } from "@/src/infrastructure/device/location-service";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  useLocalSearchParams,
  router,
  useFocusEffect,
  type Href,
} from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RouteEntryCard } from "@/src/features/booking/components/route-entry-card";
import { LocalDeliveryMapBackdrop } from "@/src/features/navigation/maps/local-delivery-map-backdrop";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { IconButton, PrimaryButton, Screen } from "@/src/shared/ui/nwc-ui";
import { useAppToast } from "@/src/shared/ui/app-toast";
import { estimateBookingQuote } from "@/src/infrastructure/laravel/booking-pricing";
import { errorReporter } from "@/src/infrastructure/observability/error-reporter";
import { type LocalDeliveryRouteTarget } from "@/src/features/booking/local-delivery-route-sheet";
import { useLocalRouteSheet } from "@/src/features/booking/hooks/use-local-route-sheet";
import { savedPlaceToAddress } from "@/src/domain/booking/account-directory-booking";

import { routeSuggestionToAddress } from "@/src/infrastructure/maps/route-autocomplete";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";
import { useAddressBook } from "@/src/features/account/hooks/use-address-book";
import type { BookingQuote, LocalDeliveryVehicle } from "@/src/domain/cargo";

export default function LocalDeliveryRouteScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const scroll = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();
  const { customer } = useCustomerAuth();
  const { fromReview, stop } = useLocalSearchParams<{
    fromReview?: string;
    stop?: string;
  }>();
  const initialStop =
    fromReview === "1" && (stop === "from" || stop === "to") ? stop : null;
  const editingReview = fromReview === "1" && router.canGoBack();
  const { localDraft, updateLocalDraft, setBookingStep } = useBookingDraft();
  const toast = useAppToast();
  const currentDraft = useRef({ localDraft, updateLocalDraft });
  currentDraft.current = { localDraft, updateLocalDraft };
  const { savedPlaces } = useAddressBook();
  const [activeTarget, setActiveTarget] =
    useState<LocalDeliveryRouteTarget | null>(initialStop);

  const [adjustingTarget, setAdjustingTarget] = useState<
    "pickup" | "destination" | null
  >(null);

  const [invalidStop, setInvalidStop] = useState<LocalDeliveryRouteTarget>();
  const [quoteError, setQuoteError] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteRequestVersion, setQuoteRequestVersion] = useState(0);
  const [deviceCity, setLocalCity] = useState<LocalCity>();
  const pickupCity = useMemo(
    () => cityForPoint(localDraft.pickup),
    [localDraft.pickup],
  );
  const localCity =
    pickupCity ?? cityForPoint(localDraft.destination) ?? deviceCity;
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
        if (!draft.pickup && !draft.destination)
          update({ pickup: address, quote: undefined });
      })
      .catch((error) => {
        if (active)
          setLocationError(
            error instanceof Error
              ? error.message
              : "Unable to find your location. Please try again.",
          );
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
  const focused = useIsFocused();
  const routeReady = bookingRouteReady("local", localDraft);
  const vehicle = localDraft.vehicle ?? "scooter";
  const quote = localDraft.quote ?? null;
  const closeEditor = () => {
    Keyboard.dismiss();
    setActiveTarget(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const [contentHeight, setContentHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  const { snap, setSnap, sheetStyle, panHandlers, keyboardOpen, mapInset } =
    useLocalRouteSheet(
      !!activeTarget,
      closeEditor,
      initialStop ? "full" : "compact",
      contentHeight && footerHeight
        ? contentHeight + footerHeight + 44
        : undefined,
    );
  const expanded = snap === "full";
  const hidden = snap === "hidden";
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener("hardwareBackPress", () => {
        if (adjustingTarget) return false;
        if (snap === "compact" && !activeTarget) return false;
        closeEditor();
        setSnap("compact");
        return true;
      });
      return () => back.remove();
    }, [snap, activeTarget, adjustingTarget, setSnap]),
  );
  useEffect(() => {
    let active = true;
    if (!focused) return;
    const { localDraft, updateLocalDraft } = currentDraft.current;
    setInvalidStop(undefined);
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
        const fields =
          error instanceof MobileApiError
            ? error.options.fieldErrors
            : undefined;
        const stop = fields?.pickup?.length
          ? "from"
          : fields?.destination?.length
            ? "to"
            : undefined;
        setInvalidStop(stop);
        setQuoteError(
          stop
            ? (stop === "from"
                ? fields?.pickup?.[0]
                : fields?.destination?.[0]) || message
            : message,
        );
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
    focused,
    routeReady,
    vehicle,
    localDraft.pickup?.latitude,
    localDraft.pickup?.longitude,
    localDraft.pickup?.area,
    localDraft.destination?.latitude,
    localDraft.destination?.longitude,
    localDraft.destination?.area,
    localDraft.pickup?.detail,
    localDraft.destination?.detail,
    quoteRequestVersion,
    toast,
  ]);
  const applySaved = (
    place: (typeof savedPlaces)[number],
    key: "pickup" | "destination",
  ) => {
    const address = savedPlaceToAddress(place);
    if (
      !cityForPoint(address) ||
      (key === "destination" &&
        localDraft.pickup &&
        !isInLocalCity(address, localCity))
    ) {
      toast.error(
        localCity
          ? `Choose a saved place within ${localCity.city}.`
          : "Search for a pickup address with a city first.",
      );
      return;
    }
    setQuoteRequestVersion((v) => v + 1);
    updateLocalDraft({ [key]: address, quote: undefined });
    closeEditor();
    setSnap("compact");
  };
  const continueBooking = () => {
    if (!routeReady) return;
    if (quote?.expiresAt && Date.parse(quote.expiresAt) <= Date.now()) {
      setQuoteRequestVersion((version) => version + 1);
      toast.info(
        "Refreshing your expired price. Review the updated amount before continuing.",
      );
      return;
    }
    updateLocalDraft({
      vehicle,
      schedule: localDraft.schedule ?? "as_soon_as_possible",
    });
    if (editingReview) {
      setBookingStep("review");
      router.back();
      return;
    }
    const sender = { name: customer?.name ?? "", phone: customer?.phone ?? "" };
    if (!localDraft.sender && validBookingContact(sender))
      updateLocalDraft({ sender });
    setBookingStep("review");
    router.push("/local-delivery/review" as Href);
  };
  const openPinAdjustment = (target: "pickup" | "destination") => {
    if (!localCity) {
      toast.error("Search for a pickup address with a city first.");
      return;
    }
    setAdjustingTarget(target);
  };
  const isEditing = Boolean(activeTarget);
  const sheetDetail =
    (localDraft.pickup &&
    localDraft.destination &&
    localDraft.pickup.latitude === localDraft.destination.latitude &&
    localDraft.pickup.longitude === localDraft.destination.longitude
      ? "Choose different pickup and delivery points."
      : "") ||
    (!localCity && locationError
      ? "Search for a pickup address or choose a saved place."
      : "") ||
    (!localCity && locating ? "Finding your location..." : "") ||
    (localCity &&
    [localDraft.pickup, localDraft.destination].some(
      (point) => point && !isInLocalCity(point, localCity),
    )
      ? `Select map locations within ${localCity.city} for pickup and delivery.`
      : "") ||
    quoteError ||
    "";

  return (
    <Screen>
      {adjustingTarget && localCity ? (
        <LocalLocationPicker
          city={localCity}
          startAtCurrentLocation={
            !localDraft[adjustingTarget] &&
            !locationError &&
            deviceCity === localCity
          }
          target={adjustingTarget}
          initial={localDraft[adjustingTarget]}
          onClose={() => setAdjustingTarget(null)}
          onConfirm={(address) => {
            setQuoteRequestVersion((v) => v + 1);
            updateLocalDraft({ [adjustingTarget]: address, quote: undefined });
            setAdjustingTarget(null);
            closeEditor();
            setSnap("compact");
          }}
        />
      ) : null}
      <View style={styles.page}>
        <LocalDeliveryMapBackdrop
          pickup={localDraft.pickup}
          destination={localDraft.destination}
          adjustingTarget={adjustingTarget}
          bottomInset={mapInset}
          routeReady={routeReady}
        />
        <View style={styles.topBar}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
        </View>
        {hidden && (
          <View
            style={[styles.reopen, { bottom: Math.max(insets.bottom, 16) }]}
          >
            <PrimaryButton
              label="Edit route"
              icon="map-marker-outline"
              onPress={() => setSnap("compact")}
            />
          </View>
        )}
        <Animated.View
          pointerEvents={hidden ? "none" : "auto"}
          accessibilityElementsHidden={hidden}
          importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
          style={[styles.sheet, sheetStyle]}
        >
          <View {...panHandlers} style={styles.grip}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={
                expanded ? "Collapse route editor" : "Expand route editor"
              }
              accessibilityHint="Drag down to hide the sheet and view the map"
              onPress={() => {
                if (expanded) closeEditor();
                setSnap(expanded ? "compact" : "full");
              }}
              style={styles.handleArea}
            >
              <View style={styles.grabber} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Hide route sheet"
              onPress={() => {
                closeEditor();
                setSnap("hidden");
              }}
              style={[styles.close, minimumTouchTarget]}
            >
              <AppIcon
                name="chevron-down"
                size={22}
                color={nwcColors.foreground}
              />
            </TouchableOpacity>
          </View>
          <ScrollView
            ref={scroll}
            onContentSizeChange={(_, h) => {
              if (!isEditing) setContentHeight(h);
            }}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.sheetContent,
              {
                paddingBottom:
                  isEditing && !keyboardOpen ? Math.max(insets.bottom, 16) : 8,
              },
            ]}
          >
            {!isEditing && !routeReady && (
              <Text style={styles.title}>Local delivery</Text>
            )}
            {!isEditing && !!sheetDetail && (
              <Text accessibilityLiveRegion="polite" style={styles.detail}>
                {sheetDetail}
              </Text>
            )}
            <RouteEntryCard
              scope="local"
              editingTarget={activeTarget}
              localCity={activeTarget === "from" ? undefined : pickupCity}
              from={{
                value: localStopLabel(localDraft.pickup),
                detail: localDraft.pickup?.area ?? "",
              }}
              to={{
                value: localStopLabel(localDraft.destination),
                detail: localDraft.destination?.area ?? "",
              }}
              onSuggestionSelect={(target, suggestion) => {
                setQuoteRequestVersion((v) => v + 1);
                updateLocalDraft({
                  [target === "from" ? "pickup" : "destination"]:
                    routeSuggestionToAddress(suggestion),
                  quote: undefined,
                });
              }}
              onActiveTargetChange={(target) => {
                setActiveTarget(target);
                scroll.current?.scrollTo({ y: 0, animated: false });
                setSnap(target ? "full" : "compact");
                if (!target) Keyboard.dismiss();
                if (target) setAdjustingTarget(null);
              }}
              onManualEntryPress={(target) =>
                openPinAdjustment(target === "from" ? "pickup" : "destination")
              }
              manualEntryLabel="Use map"
              accessibilityHint="Search nearby local pickup and destination locations"
            />
            {isEditing && savedPlaces.length > 0 && (
              <View style={styles.savedLine}>
                <Text style={styles.savedTitle}>Saved places</Text>
                {savedPlaces.map((place) => (
                  <TouchableOpacity
                    key={place.id}
                    accessibilityRole="button"
                    style={[styles.savedOption, minimumTouchTarget]}
                    onPress={() =>
                      applySaved(
                        place,
                        activeTarget === "from" ? "pickup" : "destination",
                      )
                    }
                  >
                    <AppIcon
                      name="bookmark-outline"
                      size={19}
                      color={nwcColors.muted}
                    />
                    <Text style={styles.savedChipText}>{place.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {locationError && !localDraft.pickup && !isEditing && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setLocationVersion((v) => v + 1)}
                style={[styles.savedOption, minimumTouchTarget]}
              >
                <AppIcon
                  name="crosshairs-gps"
                  size={20}
                  color={nwcColors.foreground}
                />
                <Text style={styles.savedChipText}>Retry current location</Text>
              </TouchableOpacity>
            )}
            {!isEditing && (
              <RoutePreview
                quote={quote}
                loading={routeReady && quoteLoading}
                vehicle={vehicle}
                onSelectVehicle={(nextVehicle) => {
                  if (nextVehicle !== vehicle)
                    updateLocalDraft({
                      vehicle: nextVehicle,
                      quote: undefined,
                    });
                }}
              />
            )}
          </ScrollView>
          {!isEditing && (
            <View
              onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
              style={[
                styles.actionBar,
                { paddingBottom: Math.max(insets.bottom, 16) },
              ]}
            >
              <PrimaryButton
                label={
                  invalidStop
                    ? invalidStop === "from"
                      ? "Change pickup"
                      : "Change destination"
                    : !localDraft.pickup
                      ? "Choose pickup"
                      : !localDraft.destination
                        ? "Choose destination"
                        : !routeReady
                          ? "Change destination"
                          : quote
                            ? editingReview
                              ? "Back to order"
                              : "Delivery details"
                            : quoteError
                              ? "Retry price"
                              : "Get price"
                }
                icon="arrow-right"
                loading={quoteLoading}
                disabled={quoteLoading}
                onPress={() => {
                  if (invalidStop || !routeReady) {
                    setActiveTarget(
                      invalidStop ?? (localDraft.pickup ? "to" : "from"),
                    );
                    setSnap("full");
                    scroll.current?.scrollTo({ y: 0, animated: false });
                  } else if (quote) continueBooking();
                  else setQuoteRequestVersion((v) => v + 1);
                }}
              />
            </View>
          )}
        </Animated.View>
      </View>
    </Screen>
  );
}

function RoutePreview({
  quote,
  loading,
  vehicle,
  onSelectVehicle,
}: {
  quote: BookingQuote | null;
  loading: boolean;
  vehicle: LocalDeliveryVehicle;
  onSelectVehicle: (vehicle: LocalDeliveryVehicle) => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  if (!quote && !loading) return null;
  const pending =
    quote?.breakdown?.pricingStatus === "pending_operations_pricing";
  const estimate = quote && localEstimateLabel(quote);
  const distance = quote?.distanceKm
    ? `${Number(quote.distanceKm.toFixed(1)) || "<0.1"} km`
    : "Distance pending";
  const eta = quote?.estimatedDurationMinutes
    ? `${quote.estimatedDurationMinutes} min`
    : "";
  return (
    <View style={styles.routePreview}>
      <View style={styles.routePreviewTop}>
        <View style={styles.quoteIcon}>
          <AppIcon
            name={
              vehicle === "scooter"
                ? "bike-fast"
                : vehicle === "small_van"
                  ? "van-utility"
                  : "truck-outline"
            }
            size={20}
            color={nwcColors.primaryInk}
          />
        </View>
        <View style={styles.quoteCopy}>
          <Text accessibilityLiveRegion="polite" style={styles.quoteLabel}>
            {loading
              ? "Updating price..."
              : pending
                ? (estimate ?? "Price pending")
                : quote?.formattedTotal}
          </Text>
          <Text style={styles.quoteMeta}>
            {[distance, eta].filter(Boolean).join(" · ")}
          </Text>
        </View>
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
          {loading
            ? "Checking the selected vehicle and route."
            : pending
              ? "Our team will confirm the price before payment."
              : quote?.expiresAt
                ? `Valid until ${new Date(quote.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                : "Final price is confirmed by Newworld Cargo before payment."}
        </Text>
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
    actionBar: { paddingHorizontal: 20, paddingTop: 12 },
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
    savedOption: { flexDirection: "row", alignItems: "center", gap: 10 },
    reopen: { position: "absolute", left: 20, right: 20, zIndex: 4 },
    grip: { flexDirection: "row", alignItems: "center", paddingLeft: 44 },
    close: { alignItems: "center", justifyContent: "center" },
    handleArea: {
      flex: 1,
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
    sheetContent: { paddingHorizontal: 20, gap: 14 },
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
      gap: 8,
      padding: 12,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceRaised,
    },
    routePreviewTop: { flexDirection: "row", alignItems: "center", gap: 9 },
    quoteIcon: {
      width: 38,
      height: 38,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    quoteCopy: { flex: 1 },
    quoteLabel: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 21,
      fontFamily: "Poppins_600SemiBold",
    },
    quoteMeta: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
    },
    vehicleChoices: { flexDirection: "row", gap: 6 },
    vehicleChoice: {
      flex: 1,
      minHeight: 55,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },
    vehicleChoiceActive: {
      borderColor: nwcColors.primary,
      backgroundColor: nwcColors.primary,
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
    savedLine: { gap: 8 },
    savedTitle: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    savedChipText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_700Bold",
    },
  });

const vehicleCapacity: Record<LocalDeliveryVehicle, string> = {
  scooter: "Up to 8 kg",
  small_van: "Up to 50 kg",
  cargo_van: "Up to 300 kg",
};
