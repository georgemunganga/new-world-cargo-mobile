import { CustomerConfirmationDialog } from "@/src/shared/ui/customer-confirmation-dialog";
import { StopPicker } from "../../components/request-stops";
import { localQuoteRequest } from "@/src/domain/booking/custom-route";
import { RoundCheck } from "@/src/shared/ui/round-check";
import {SavedStops} from "../../components/saved-stops";
import { DeliveryPayment } from "../../components/delivery-payment";
import { VehicleArt } from "../../components/vehicle-art";
import { Skeleton, SkeletonGroup } from "@/src/shared/ui/skeleton";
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
  inLocalArea,
  LOCAL_AREA_MESSAGE,
  LUSAKA_CENTRE,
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
  TouchableOpacity,
  View,
} from "react-native";
import { sectionHeadingFont, Text } from "@/src/shared/ui/typography";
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

const defaultMapCity = { ...LUSAKA_CENTRE, city: "Lusaka" };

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
  const [addingStop, setAddingStop] = useState(false);
  const [confirmStops,setConfirmStops] = useState(false);
  const { customDraft, resetCustomDraft, updateCustomDraft, localDraft, updateLocalDraft, setBookingStep } = useBookingDraft();
  const toast = useAppToast();
  const currentDraft = useRef({ localDraft, updateLocalDraft });
  currentDraft.current = { localDraft, updateLocalDraft };
  const { savedPlaces } = useAddressBook();
  const [activeTarget, setActiveTarget] =
    useState<LocalDeliveryRouteTarget | null>(initialStop);

  const [useGps,setUseGps]=useState(false);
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
        if (!inLocalArea(address)) {
          setLocalCity(undefined);
          setLocationError(LOCAL_AREA_MESSAGE);
          return;
        }
        setLocalCity(cityForPoint(address));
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
    setInvalidStop(
      localDraft.pickup && !inLocalArea(localDraft.pickup) ? "from" : undefined,
    );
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
  useEffect(() => {
    if (!focused || !quote?.expiresAt) return;
    const delay = Date.parse(quote.expiresAt) - Date.now();
    if (!Number.isFinite(delay) || delay > 2147483647) return;
    const timer = setTimeout(() => {
      const current = currentDraft.current;
      if (current.localDraft.quote !== quote) return;
      current.updateLocalDraft({ quote: undefined });
      setQuoteError("Estimate expired. Check the latest price.");
    }, Math.max(0, delay));
    return () => clearTimeout(timer);
  }, [focused, quote]);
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
      toast.error(LOCAL_AREA_MESSAGE);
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
    (!localDraft.pickup && locationError === LOCAL_AREA_MESSAGE
      ? LOCAL_AREA_MESSAGE
      : "") ||
    (!localCity && locating ? "Finding your location..." : "") ||
    ([localDraft.pickup, localDraft.destination].some(
      (point) => point && !inLocalArea(point),
    )
      ? LOCAL_AREA_MESSAGE
      : "") ||
    quoteError ||
    (quote?.breakdown?.courierAvailability === "unavailable" &&
    localDraft.schedule !== "scheduled"
      ? "No couriers available now. You can schedule pickup in Delivery details."
      : "");

  return (
    <Screen>
      <CustomerConfirmationDialog visible={confirmStops} title="Add another delivery?"
        detail={"For multiple stops, NWC will confirm the full price before payment." + (customDraft.pickup || customDraft.destination || customDraft.requestDetail || customDraft.cargoItems?.length || customDraft.requestType ? " Choosing an address replaces your unfinished custom request." : "")}
        approveLabel="Choose address" onDismiss={()=>setConfirmStops(false)} onApprove={()=>{setConfirmStops(false);setAddingStop(true)}}/>
      {addingStop && localDraft.destination && <StopPicker previous={localDraft.destination} close={()=>setAddingStop(false)} choose={point=>{
        if(!localDraft.destination)return;
        setAddingStop(false);
        resetCustomDraft();
        updateCustomDraft({...localQuoteRequest(localDraft),stops:[localDraft.destination],destination:point});
        router.push("/custom/route" as Href);
      }}/>}
      {adjustingTarget ? (
        <LocalLocationPicker
          city={localCity ?? defaultMapCity}
          startAtCurrentLocation={useGps||!localDraft[adjustingTarget]}
          target={adjustingTarget}
          localDraft={localDraft}
          otherStop={adjustingTarget==="pickup"?localDraft.destination:localDraft.pickup}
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
        {focused && <LocalDeliveryMapBackdrop
          pickup={localDraft.pickup}
          destination={localDraft.destination}
          adjustingTarget={adjustingTarget}
          bottomInset={mapInset}
          routeReady={routeReady}
        />}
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
            <Text accessibilityRole="header" style={styles.title}>
              Local delivery
            </Text>
            {!isEditing && !!sheetDetail && (
              <Text accessibilityLiveRegion="polite" style={styles.detail}>
                {sheetDetail}
              </Text>
            )}
            <RouteEntryCard
              savedPlaces={isEditing&&<SavedStops places={savedPlaces} select={place=>applySaved(place,activeTarget==="from"?"pickup":"destination")}/>}
              onAddStop={localDraft.pickup && localDraft.destination ? ()=>setConfirmStops(true) : undefined}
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
              onManualEntryPress={(target,current) => {setUseGps(!!current);openPinAdjustment(target === "from" ? "pickup" : "destination")}}
              manualEntryLabel="Use map"
              accessibilityHint="Search nearby local pickup and destination locations"
            />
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
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                <DeliveryPayment />
                <View style={{ flex: 1 }}>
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
              </View>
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
      {(loading || quote) && (
        <View style={styles.routePreviewTop}>
          {loading ? (
            <SkeletonGroup
              label="Updating price"
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                flex: 1,
              }}
            >
              <Skeleton style={{ height: 20, width: "36%", borderRadius: 9 }} />
              <Skeleton style={{ height: 14, width: "32%", borderRadius: 7 }} />
            </SkeletonGroup>
          ) : (
            <>
              <Text accessibilityLiveRegion="polite" style={styles.quoteLabel}>
                {pending
                  ? (estimate ?? "Price pending")
                  : quote?.formattedTotal}
              </Text>
              <Text style={styles.quoteMeta}>
                {[distance, eta].filter(Boolean).join(" · ")}
              </Text>
            </>
          )}
        </View>
      )}
      <View style={styles.vehicleChoices}>
        {(["scooter", "small_van", "cargo_van"] as LocalDeliveryVehicle[]).map(
          (choice) => (
            <TouchableOpacity
              key={choice}
              accessibilityRole="radio"
              accessibilityState={{ checked: vehicle === choice }}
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
              <View style={{ position: "absolute", top: 5, right: 5, zIndex: 1 }}>
                <RoundCheck checked={vehicle === choice} size={17} />
              </View>
              <VehicleArt vehicle={choice} />
              <Text
                style={[
                  styles.vehicleName,
                  vehicle === choice && styles.vehicleNameActive,
                ]}
              >
                {vehicleLabels[choice]}
              </Text>
              <Text
                style={[
                  styles.capacityText,
                  vehicle === choice && styles.vehicleNameActive,
                ]}
              >
                {vehicleCapacity[choice]}
              </Text>
            </TouchableOpacity>
          ),
        )}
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
      fontSize: 24,
      lineHeight: 31,
      fontFamily: sectionHeadingFont,
      letterSpacing: -0.8,
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
      marginTop: 2,
    },
    routePreview: { gap: 12 },
    routePreviewTop: {
      minHeight: 28,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 6,
    },
    quoteLabel: {
      fontSize: 18,
      lineHeight: 25,
      color: nwcColors.foreground,
      fontFamily: "Poppins_700Bold",
    },
    quoteMeta: {
      fontSize: 13,
      lineHeight: 19,
      color: nwcColors.muted,
      fontFamily: "Poppins_500Medium",
    },
    vehicleChoices: { flexDirection: "row", gap: 8 },
    vehicleChoice: {
      flex: 1,
      paddingTop: 6,
      paddingBottom: 10,
      paddingHorizontal: 4,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: nwcColors.surfaceRaised,
      backgroundColor: nwcColors.surfaceRaised,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },
    vehicleChoiceActive: {
      borderColor: nwcColors.primary,
      backgroundColor: nwcColors.surfaceAccent,
    },
    vehicleName: {
      color: nwcColors.foreground,
      fontFamily: "Poppins_600SemiBold",
      fontSize: 13,
      lineHeight: 18,
      textAlign: "center",
    },
    vehicleNameActive: { color: nwcColors.foreground },
    capacityText: {
      fontSize: 11,
      lineHeight: 15,
      color: nwcColors.muted,
      fontFamily: "Poppins_500Medium",
      textAlign: "center",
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
