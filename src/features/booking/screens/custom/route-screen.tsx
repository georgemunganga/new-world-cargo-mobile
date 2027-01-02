import { RequestStops, StopPicker } from "../../components/request-stops";
import { useEffect, useState } from "react";
import { Keyboard, TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useAddressBook } from "@/src/features/account/hooks/use-address-book";
import { savedPlaceToAddress } from "@/src/domain/booking/account-directory-booking";
import { LocalLocationPicker } from "@/src/features/navigation/maps/local-location-picker";
import { routeSuggestionToAddress } from "@/src/infrastructure/maps/route-autocomplete";
import {
  bookingIssues,
  completeBookingAddress,
} from "@/src/domain/booking/booking-validation";
import { cargoItemsSummary } from "@/src/domain/booking/booking-cargo";
import type { Address } from "@/src/domain/cargo";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { Text } from "@/src/shared/ui/typography";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";
import { PrimaryButton, SecondaryButton } from "@/src/shared/ui/nwc-ui";
import { SavedStops } from "../../components/saved-stops";
import { DeliverySheet } from "../../components/local-order-editor";
import { RouteStops } from "../../components/lane-planner";
import { BookingMapDrawerFrame } from "../../components/booking-map-drawer-frame";
import { RouteEntryCard } from "../../components/route-entry-card";
import { useBookingDraft } from "../../state/booking-draft";
import { customRequestEditChoices } from "../../booking-review-edits";
import { CustomEditor, ManualStop, type Field } from "./custom-editor";

type Stop = "from" | "to";
export default function CustomRouteScreen() {
  const { customDraft: d, updateCustomDraft: update } = useBookingDraft();
  const { customer } = useCustomerAuth();
  const { savedPlaces } = useAddressBook();
  const c = useNwcColors();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const [field, setField] = useState<Field | null>(null);
  const [target, setTarget] = useState<Stop | null>(null);
  const [mode, setMode] = useState<"search" | "map" | "gps" | "manual">(
    "search",
  );
  useEffect(() => {
    if (!d.contact && customer)
      update({
        contact: { name: customer.name ?? "", phone: customer.phone ?? "" },
      });
  }, [customer, d.contact, update]);
  const issues = bookingIssues("custom", d);
  const checkContact =
    !!d.contact?.phone && issues.some((i) => i.section === "contacts");
  const request = customRequestEditChoices.find((o) => o.id === d.requestType);
  const stopIssue = issues.find((i) => i.field === "stops");
  const routeReady = !issues.some(
    (i) => i.section === "route" && i.field !== "stops",
  );
  const [stopIndex, setStopIndex] = useState<number | null>(null);
  const points =
    d.pickup && d.destination
      ? [d.pickup, ...(d.stops ?? []), d.destination]
      : [];
  function changePoints(next: Address[]) {
    update({
      pickup: next[0],
      destination: next[next.length - 1],
      stops: next.slice(1, -1),
      quote: undefined,
    });
    setStopIndex(null);
  }
  const missing = !completeBookingAddress(d.pickup)
    ? "from"
    : !routeReady
      ? "to"
      : null;
  const next: Field | null =
    !request || (d.requestDetail?.length ?? 0) > 4000
      ? "request"
      : issues.some((i) => i.section === "cargo")
        ? "cargo"
        : issues.some((i) => i.section === "contacts")
          ? "contact"
          : null;
  const action =
    missing === "from"
      ? "Choose pickup"
      : missing
        ? "Choose destination"
        : next === "request"
          ? "Choose request type"
          : next === "cargo"
            ? "Add cargo"
            : next === "contact"
              ? checkContact
                ? "Check contact details"
                : "Add contact details"
              : edit
                ? "Back to review"
                : "Review request";
  function open(stop: Stop | null) {
    Keyboard.dismiss();
    setMode("search");
    setTarget(stop);
  }
  function choose(stop: Stop, address: Address) {
    update({
      [stop === "from" ? "pickup" : "destination"]: address,
      quote: undefined,
    });
    open(stop === "from" && !d.destination ? "to" : null);
  }
  function proceed() {
    if (missing) return open(missing);
    if (next) return setField(next);
    if (edit && router.canGoBack()) router.back();
    else router.push("/custom/review" as never);
  }
  function row(key: Field, icon: AppIconName, label: string, detail: string) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => setField(key)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          minHeight: 62,
          paddingVertical: 10,
          borderTopWidth: key === "request" ? 0 : 1,
          borderColor: c.border,
        }}
      >
        <AppIcon name={icon} size={22} color={c.foreground} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={{
              color: c.foreground,
              fontSize: 15,
              fontFamily: "Poppins_600SemiBold",
            }}
          >
            {label}
          </Text>
          <Text numberOfLines={1} style={{ color: c.muted, fontSize: 13 }}>
            {detail}
          </Text>
        </View>
        <AppIcon name="chevron-right" color={c.muted} />
      </TouchableOpacity>
    );
  }
  const pickup = target === "from";
  const selected = pickup ? d.pickup : d.destination;
  const initial =
    mode === "gps" ||
    selected?.branchId ||
    selected?.latitude == null ||
    selected.longitude == null
      ? undefined
      : selected;
  return (
    <>
      <BookingMapDrawerFrame
        planner
        service="custom"
        serviceLabel="Custom request"
        stepLabel=""
        stepPosition=""
        title="Custom request"
        detail=""
        pickup={d.pickup}
        destination={d.destination}
        overviewPoints={d.stops}
        routeReady={routeReady}
        footer={
          <PrimaryButton
            label={action}
            disabled={!!stopIssue}
            onPress={proceed}
          />
        }
      >
        {points.length > 2 ? (
          <RequestStops
            points={points}
            edit={(index) => (index === 0 ? open("from") : setStopIndex(index))}
            change={changePoints}
          />
        ) : (
          <RouteStops
            pickup={d.pickup}
            destination={d.destination}
            setTarget={open}
          />
        )}
        {points.length >= 2 && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setStopIndex(points.length)}
            style={{
              alignSelf: "flex-start",
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingHorizontal: 14,
              minHeight: 44,
              borderRadius: 22,
              backgroundColor: c.surfaceRaised,
              borderColor: c.border,
              borderWidth: 1,
            }}
          >
            <AppIcon name="plus" color={c.foreground} size={18} />
            <Text
              style={{ color: c.foreground, fontFamily: "Poppins_600SemiBold" }}
            >
              Add stop
            </Text>
          </TouchableOpacity>
        )}
        {stopIssue && (
          <Text accessibilityRole="alert" style={{ color: c.error }}>
            {stopIssue.message}
          </Text>
        )}
        <View>
          {row(
            "request",
            "clipboard-text-outline",
            "Request type",
            request?.title ?? "Special cargo, business or other",
          )}
          {row(
            "cargo",
            "package-variant-closed",
            "Cargo",
            cargoItemsSummary(d.cargoItems, "Items, photos and documents"),
          )}
          {row(
            "contact",
            "account-outline",
            "Contact",
            checkContact
              ? "Check the name and phone country code"
              : [d.contact?.name, d.contact?.phone]
                  .filter(Boolean)
                  .join("  /  ") || "Name and phone number",
          )}
        </View>
      </BookingMapDrawerFrame>
      {stopIndex !== null && (
        <StopPicker
          initial={points[stopIndex]}
          previous={points[stopIndex - 1]}
          close={() => setStopIndex(null)}
          choose={(point) => {
            const next = [...points];
            next[stopIndex] = point;
            changePoints(next);
          }}
        />
      )}
      {field && <CustomEditor field={field} close={() => setField(null)} />}
      {target &&
        (mode === "search" ? (
          <DeliverySheet
            title={pickup ? "Choose pickup" : "Choose destination"}
            height={720}
            onClose={() => open(null)}
            footer={
              <SecondaryButton
                label="Enter address manually"
                onPress={() => {
                  Keyboard.dismiss();
                  setMode("manual");
                }}
              />
            }
          >
            <RouteEntryCard
              scope="custom"
              editingTarget={target}
              onActiveTargetChange={open}
              savedPlaces={
                <SavedStops
                  places={savedPlaces}
                  select={(place) => choose(target, savedPlaceToAddress(place))}
                />
              }
              from={{
                value: d.pickup?.detail ?? "",
                detail: d.pickup?.area ?? "",
              }}
              to={{
                value: d.destination?.detail ?? "",
                detail: d.destination?.area ?? "",
              }}
              onSuggestionSelect={(stop, suggestion) =>
                choose(stop, routeSuggestionToAddress(suggestion))
              }
              onManualEntryPress={(stop, current) => {
                setTarget(stop);
                setMode(current ? "gps" : "map");
              }}
            />
          </DeliverySheet>
        ) : mode === "manual" ? (
          <ManualStop
            pickup={pickup}
            initial={selected}
            choose={(address) => choose(target, address)}
            close={() => setMode("search")}
          />
        ) : (
          <LocalLocationPicker
            restrictToCity={false}
            city={{
              city: initial?.city || "Lusaka",
              latitude: initial?.latitude ?? -15.3875,
              longitude: initial?.longitude ?? 28.3228,
            }}
            initial={initial}
            startAtCurrentLocation={!initial}
            target={pickup ? "pickup" : "destination"}
            otherStop={pickup ? d.destination : d.pickup}
            onConfirm={(address) => choose(target, address)}
            onClose={() => setMode("search")}
          />
        ))}
    </>
  );
}
