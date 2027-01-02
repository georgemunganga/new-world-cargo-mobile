import { lanePrice } from "../lane-price";
import { RoundCheck } from "@/src/shared/ui/round-check";
import { CustomerConfirmationDialog } from "@/src/shared/ui/customer-confirmation-dialog";
import { localIntercityStops } from "@/src/domain/booking/booking-validation";
import { useStartBooking } from "../hooks/use-start-booking";
import { OriginOfficePicker } from "./origin-office-picker";
import { NwcSwitch } from "@/src/shared/ui/nwc-switch";
import { vehicleLabels } from "../local-vehicle";
import { VehicleArt } from "./vehicle-art";
import type { LocalDeliveryVehicle } from "@/src/domain/cargo";
import { useEffect, useState, type ReactNode } from "react";
import { Keyboard, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, useLocalSearchParams } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { BookingMapDrawerFrame } from "./booking-map-drawer-frame";
import { DeliverySheet } from "./local-order-editor";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";
import { PrimaryButton } from "@/src/shared/ui/nwc-ui";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { bookingIssues } from "@/src/domain/booking/booking-validation";
import type {
  Address,
  ImportBookingDraft,
  IntercityBookingDraft,
} from "@/src/domain/cargo";
import { useBookingDraft } from "../state/booking-draft";
import { useReviewedBookingQuote } from "../hooks/use-reviewed-booking-quote";
import { ImportCargoFields } from "../screens/import/cargo-screen";
import { IntercityCargoFields } from "../screens/intercity/cargo-screen";
import { ImportContactsFields } from "../screens/import/consignee-screen";
import { IntercityContactsFields } from "../screens/intercity/contacts-screen";
import { localStopLabel } from "../local-stop-label";

type Stop = "from" | "to";
type Field = "cargo" | "contacts" | "vehicle";
type Props = {
  service: "intercity" | "import";
  pickup?: Address;
  destination?: Address;
  overviewPoints?: Address[];
  door?: boolean;
  switchDelivery?: (next: boolean) => boolean;
  retryDelivery?: () => Promise<void>;
  routeReady: boolean;
  children: (target: Stop, change: (target: Stop | null) => void) => ReactNode;
};
function Option({
  label,
  detail,
  icon,
  chosen,
  onPress,
}: {
  label: string;
  detail: string;
  icon: AppIconName;
  chosen: boolean;
  onPress: () => void;
}) {
  const c = useNwcColors();
  return (
    <TouchableOpacity
      accessibilityRole="radio"
      accessibilityState={{ checked: chosen }}
      onPress={onPress}
      style={{
        flex: 1,
        gap: 3,
        borderRadius: 20,
        padding: 12,
        borderWidth: 1.5,
        borderColor: chosen ? c.primary : c.border,
        backgroundColor: c.surfaceRaised,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <AppIcon name={icon} size={24} color={c.foreground} />
        <RoundCheck checked={chosen} size={20} />
      </View>
      <Text
        style={{
          fontFamily: "Poppins_600SemiBold",
          color: c.foreground,
          fontSize: 15,
        }}
      >
        {label}
      </Text>
      <Text style={{ color: c.muted, fontSize: 12 }}>{detail}</Text>
    </TouchableOpacity>
  );
}
export function LanePlanner({
  service,
  pickup,
  destination,
  overviewPoints,
  door,
  switchDelivery,
  retryDelivery,
  routeReady,
  children,
}: Props) {
  const c = useNwcColors();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const international = service === "import";
  const {
    importDraft,
    intercityDraft,
    updateImportDraft,
    updateIntercityDraft,
  } = useBookingDraft();
  const draft = international ? importDraft : intercityDraft;
  const [target, setTarget] = useState<Stop | null>(
    edit === "destination" ? "to" : null,
  );
  const [field, setField] = useState<Field | null>(
    edit === "cargo" || edit === "contacts" ? edit : null,
  );
  const startBooking = useStartBooking();
  const localStops = !international
    ? localIntercityStops(intercityDraft)
    : undefined;
  const sameCity =
    !international &&
    routeReady &&
    !!pickup?.city.trim() &&
    pickup.city.trim().toLowerCase() === destination?.city.trim().toLowerCase();
  const guardKey =
    localStops || sameCity ? JSON.stringify([pickup, destination]) : undefined;
  const [dismissed, setDismissed] = useState<string>();
  useEffect(() => setDismissed(undefined), [guardKey]);
  const issues = bookingIssues(service, draft);
  const cargoReady = !issues.some((i) => i.section === "cargo");
  const contactsReady = !issues.some((i) => i.section === "contacts");
  const focused = useIsFocused();
  const showGuard =
    !!guardKey && guardKey !== dismissed && focused && !target && !field;
  const quoteEnabled =
    !showGuard && focused && routeReady && cargoReady && !field && !target;
  const pricing = useReviewedBookingQuote(
    service,
    draft,
    international ? updateImportDraft : updateIntercityDraft,
    quoteEnabled,
  );
  const estimate = lanePrice(draft.quote,international);
  const price = quoteEnabled && !pricing.loading && !pricing.error ? estimate.amount : undefined;
  const contacts = international
    ? importDraft.consignee?.name
    : [intercityDraft.sender?.name, intercityDraft.receiver?.name]
        .filter(Boolean)
        .join(" to ");
  const cargo = draft.cargoItems
    ?.map((x) => x.quantity + " \u00d7 " + x.name)
    .join(", ");
  const title = international ? "International imports" : "City-to-City";
  const methodRequired = international && !importDraft.method;
  const routeMissing = !pickup ? "from" : !destination ? "to" : null;
  const home = international && door && !!importDraft.destinationAddress;
  const missingHub = home && !importDraft.receivingHubBranchId;
  const invalidRoute = !routeReady && !routeMissing && !methodRequired;
  const action = localStops
    ? "Switch to Local Delivery"
    : routeMissing === "from"
      ? international
        ? "Choose origin office"
        : "Choose pickup"
      : routeMissing === "to"
        ? "Choose destination"
        : methodRequired
          ? "Choose air or sea"
          : invalidRoute
            ? missingHub
              ? "Retry delivery check"
              : "Check locations"
            : !cargoReady
              ? "Add cargo"
              : !contactsReady
                ? "Add contact details"
                : edit
                  ? "Back to review"
                  : "Review" + (international && price ? "  \u00b7  " + price : "");
  function proceed() {
    if (localStops) return setDismissed(undefined);
    if (routeMissing) return setTarget(routeMissing);
    if (missingHub) return void retryDelivery?.();
    if (invalidRoute) return setTarget("to");
    if (!cargoReady) return setField("cargo");
    if (!contactsReady) return setField("contacts");
    if (issues.length) return;
    if (edit && router.canGoBack()) router.back();
    else router.push(("/" + service + "/review") as never);
  }
  const toggle = international && (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 5,
        minHeight: 58,
      }}
    >
      <AppIcon name="home-outline" color={c.foreground} size={22} />
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: "Poppins_600SemiBold",
            color: c.foreground,
            fontSize: 15,
          }}
        >
          Deliver to my address
        </Text>
        <Text style={{ fontSize: 12, color: c.muted }}>
          {!door
            ? "Collect at an NWC branch"
            : missingHub
              ? "Delivery availability unconfirmed"
              : importDraft.onwardDelivery === "intercity"
                ? "City-to-City delivery"
                : home
                  ? "Local delivery"
                  : "Choose a location in Zambia"}
        </Text>
      </View>
      <NwcSwitch
        accessibilityLabel="Deliver to my address"
        value={!!door}
        onValueChange={(next) => {
          const restored = switchDelivery?.(next);
          if (!restored) setTarget("to");
          else if (target === "to") setTarget(null);
        }}
      />
    </View>
  );
  function row(
    name: Field,
    icon: AppIconName,
    label: string,
    subtitle?: string,
  ) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => setField(name)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: 62,
          paddingVertical: 10,
          gap: 14,
          borderTopWidth: name === "contacts" ? 1 : 0,
          borderColor: c.border,
        }}
      >
        <AppIcon name={icon} color={c.foreground} size={22} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={{
              color: c.foreground,
              fontFamily: "Poppins_600SemiBold",
              fontSize: 15,
            }}
          >
            {label}
          </Text>
          <Text numberOfLines={1} style={{ color: c.muted, fontSize: 13 }}>
            {subtitle}
          </Text>
        </View>
        <AppIcon name="chevron-right" color={c.muted} />
      </TouchableOpacity>
    );
  }
  return (
    <>
      {showGuard && (
        <CustomerConfirmationDialog
          visible
          title={
            localStops
              ? "Switch to Local Delivery?"
              : "Both stops are in the same city"
          }
          detail={
            localStops
              ? "Both stops are in Greater Lusaka. " +
                (pickup?.branchId || destination?.branchId
                  ? "Choose a street address for each branch stop after switching. "
                  : "We'll keep your addresses, parcel and contacts. ") +
                "You can review the local price before booking."
              : "Local Delivery is only available in Greater Lusaka. You can keep this route with City-to-City or edit your stops."
          }
          dismissLabel="Edit route"
          approveLabel={localStops ? "Switch" : "Continue"}
          onDismiss={() => {
            setDismissed(guardKey);
            setTarget("to");
          }}
          onApprove={() => {
            setDismissed(guardKey);
            if (localStops) void startBooking("local", true);
          }}
        />
      )}
      <BookingMapDrawerFrame
        planner
        showVehicle={!!home && importDraft.onwardDelivery === "local"}
        service={service}
        title={title}
        serviceLabel={title}
        stepLabel=""
        stepPosition=""
        detail=""
        pickup={pickup}
        destination={destination}
        routeReady={routeReady}
        overviewPoints={overviewPoints}
        footer={
          <>
            {quoteEnabled && pricing.loading && (
              <Text
                accessibilityLiveRegion="polite"
                style={{ textAlign: "center", color: c.muted }}
              >
                Checking price...
              </Text>
            )}
            {quoteEnabled &&
              !pricing.loading &&
              !pricing.error &&
              (!international || !contactsReady || !price) && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ textAlign: "center", color: c.foreground, ...(!international && price ? {fontSize:23,fontFamily:"Poppins_700Bold"} : {}) }}
                >
                  {price || (international ? "USD quote on request" : "Checking price...")}
                </Text>
              )}
            {quoteEnabled && !!pricing.error && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={pricing.refresh}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Text style={{ textAlign: "center", color: c.foreground }}>
                  Price unavailable. Tap to retry
                </Text>
              </TouchableOpacity>
            )}
            <PrimaryButton
              label={action}
              disabled={
                (!routeMissing && methodRequired) ||
                (!issues.length && pricing.loading)
              }
              onPress={proceed}
            />
          </>
        }
      >
        <RouteStops
          pickup={pickup}
          destination={destination}
          international={international}
          door={door}
          originCity={importDraft.originCity}
          originCountry={importDraft.originCountry}
          setTarget={setTarget}
        />
        {toggle}
        {missingHub && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void retryDelivery?.()}
            style={{ paddingVertical: 10 }}
          >
            <Text style={{ color: c.error }}>
              Unable to confirm delivery. Tap to retry.
            </Text>
          </TouchableOpacity>
        )}
        {invalidRoute && !missingHub && !localStops && (
          <Text accessibilityRole="alert" style={{ color: c.error }}>
            {issues.find((i) => i.section === "route")?.message}
          </Text>
        )}
        <View style={{ flexDirection: "row", gap: 10 }}>
          {international ? (
            <>
              <Option
                label="Air freight"
                detail="Time-sensitive cargo"
                icon="airplane"
                chosen={importDraft.method === "air"}
                onPress={() =>
                  updateImportDraft({ method: "air", quote: undefined })
                }
              />
              <Option
                label="Sea freight"
                detail="Larger shipments"
                icon="ferry"
                chosen={importDraft.method === "sea"}
                onPress={() =>
                  updateImportDraft({ method: "sea", quote: undefined })
                }
              />
            </>
          ) : (
            <>
              <Option
                label="Collection"
                detail="At an NWC branch"
                icon="storefront-outline"
                chosen={intercityDraft.fulfilment === "collection"}
                onPress={() =>
                  destination && !destination.branchId
                    ? setTarget("to")
                    : updateIntercityDraft({
                        fulfilment: "collection",
                        quote: undefined,
                      })
                }
              />
              <Option
                label="Door delivery"
                detail="To the address"
                icon="home-outline"
                chosen={intercityDraft.fulfilment === "door_delivery"}
                onPress={() =>
                  destination && destination.branchId
                    ? setTarget("to")
                    : updateIntercityDraft({
                        fulfilment: "door_delivery",
                        quote: undefined,
                      })
                }
              />
            </>
          )}
        </View>
        <View style={{ paddingHorizontal: 6 }}>
          {home &&
            importDraft.onwardDelivery === "local" &&
            row(
              "vehicle",
              "truck-outline",
              "Delivery vehicle",
              vehicleLabels[importDraft.onwardVehicle ?? "scooter"],
            )}
          {row(
            "cargo",
            "package-variant-closed",
            "Cargo",
            cargoReady ? cargo : "Items, photos and documents",
          )}
          {row(
            "contacts",
            "account-outline",
            international ? "Receiver" : "Sender and receiver",
            contactsReady
              ? contacts
              : international
                ? "Contact and optional supplier"
                : "Names and phone numbers",
          )}
        </View>
      </BookingMapDrawerFrame>
      {international && target === "from" ? (
        <OriginOfficePicker
          current={importDraft.originBranchId}
          close={() => setTarget(null)}
          confirm={(office) => {
            updateImportDraft({
              quote: undefined,
              originCountry: office.country,
              originCity: office.city,
              originBranchId: office.branchId,
              originLatitude: office.latitude,
              originLongitude: office.longitude,
            });
            setTarget(destination ? null : "to");
          }}
        />
      ) : (
        target && (
          <DeliverySheet
            title={
              international
                ? "Receive in Zambia"
                : target === "from"
                  ? "Choose pickup"
                  : "Choose destination"
            }
            height={720}
            onClose={() => setTarget(null)}
            footer={null}
          >
            {international && target === "to" && (
              <Text style={{ color: c.muted, fontSize: 13, paddingBottom: 10 }}>
                Choose a branch to collect, or an address for delivery.
              </Text>
            )}
            {!international && target === "to" && (
              <Text style={{ color: c.muted, paddingBottom: 8 }}>
                Choose an NWC branch for collection or an address for door
                delivery.
              </Text>
            )}
            {children(target, (next) => {
              if (!next) Keyboard.dismiss();
              setTarget(next);
            })}
          </DeliverySheet>
        )
      )}
      {field === "vehicle" && importDraft.destinationAddress && (
        <VehicleEditor close={() => setField(null)} />
      )}
      {field && field !== "vehicle" && (
        <EditDetails
          field={field}
          draft={draft}
          close={() => setField(null)}
          save={() => {
            setField(null);
            if (edit === field && router.canGoBack()) router.back();
          }}
        />
      )}
    </>
  );
}
function EditDetails({
  field,
  draft,
  close,
  save,
}: {
  field: Field;
  draft: ImportBookingDraft | IntercityBookingDraft;
  close: () => void;
  save: () => void;
}) {
  const c = useNwcColors();
  const { updateImportDraft, updateIntercityDraft } = useBookingDraft();
  const [changes, setChanges] = useState<
    Partial<ImportBookingDraft> | Partial<IntercityBookingDraft>
  >({});
  const patch = (next: typeof changes) =>
    setChanges((old) => ({ ...old, ...next }));
  const [attempted, setAttempted] = useState(false);
  const issue = bookingIssues(draft.service, { ...draft, ...changes }).find(
    (i) => i.section === field,
  );
  const International =
    field === "cargo" ? ImportCargoFields : ImportContactsFields;
  const Intercity =
    field === "cargo" ? IntercityCargoFields : IntercityContactsFields;
  return (
    <DeliverySheet
      title={
        field === "cargo"
          ? "Cargo details"
          : draft.service === "import"
            ? "Receiver and supplier"
            : "Sender and receiver"
      }
      height={field === "contacts" ? 560 : 710}
      allowTallCompact={field === "contacts" || draft.service === "intercity"}
      onClose={close}
      footer={
        <>
          {issue && attempted && (
            <Text accessibilityRole="alert" style={{ color: c.error }}>
              {issue.message}
            </Text>
          )}
          <PrimaryButton
            label="Done"
            onPress={() => {
              if (issue) {
                setAttempted(true);
                return;
              }
              if (draft.service === "import")
                updateImportDraft({
                  ...(changes as Partial<ImportBookingDraft>),
                  quote: undefined,
                });
              else
                updateIntercityDraft({
                  ...(changes as Partial<IntercityBookingDraft>),
                  quote: undefined,
                });
              save();
            }}
          />
        </>
      }
    >
      {draft.service === "import" ? (
        <International
          importDraft={{
            ...draft,
            ...(changes as Partial<ImportBookingDraft>),
          }}
          updateImportDraft={patch}
        />
      ) : (
        <Intercity
          intercityDraft={{
            ...draft,
            ...(changes as Partial<IntercityBookingDraft>),
          }}
          updateIntercityDraft={patch}
        />
      )}
    </DeliverySheet>
  );
}

function VehicleEditor({ close }: { close: () => void }) {
  const c = useNwcColors();
  const { importDraft, updateImportDraft } = useBookingDraft();
  const [vehicle, setVehicle] = useState<LocalDeliveryVehicle>(
    importDraft.onwardVehicle ?? "scooter",
  );
  return (
    <DeliverySheet
      title="Local delivery vehicle"
      height={285}
      onClose={close}
      footer={
        <PrimaryButton
          label="Done"
          onPress={() => {
            updateImportDraft({ onwardVehicle: vehicle, quote: undefined });
            close();
          }}
        />
      }
    >
      <View style={{ flexDirection: "row", gap: 6 }}>
        {(Object.keys(vehicleLabels) as LocalDeliveryVehicle[]).map((v) => (
          <TouchableOpacity
            key={v}
            accessibilityRole="radio"
            accessibilityState={{ checked: v === vehicle }}
            onPress={() => setVehicle(v)}
            style={{
              flex: 1,
              alignItems: "center",
              paddingVertical: 8,
              borderRadius: 18,
              borderWidth: 1.5,
              borderColor: v === vehicle ? c.primary : c.border,
            }}
          >
            <RoundCheck checked={v === vehicle} size={18} />
            <VehicleArt small vehicle={v} />
            <Text style={{ color: c.foreground, fontSize: 13 }}>
              {vehicleLabels[v]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </DeliverySheet>
  );
}

export function RouteStops({
  pickup,
  destination,
  international = false,
  door,
  originCity,
  originCountry,
  setTarget,
}: {
  pickup?: Address;
  destination?: Address;
  international?: boolean;
  door?: boolean;
  originCity?: string;
  originCountry?: string;
  setTarget: (stop: Stop) => void;
}) {
  const c = useNwcColors();
  return (
    <View
      style={{
        borderRadius: 22,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.surfaceRaised,
      }}
    >
      {(["from", "to"] as const).map((stop, i) => {
        const point = i ? destination : pickup;
        const label = international
          ? i
            ? !destination
              ? "Receive in Zambia"
              : door
                ? "Delivery address"
                : "Collection branch"
            : "Origin office"
          : i
            ? "Destination"
            : "Pickup";
        const value = point
          ? international && !i
            ? [originCity, originCountry].filter(Boolean).join(", ")
            : point.branchId && point.label
              ? point.label
              : localStopLabel({ detail: point.detail }) || point.city
          : "";
        return (
          <TouchableOpacity
            key={stop}
            accessibilityRole="button"
            accessibilityLabel={label + ", " + (value || "Choose location")}
            onPress={() => setTarget(stop)}
            style={{
              minHeight: 60,
              flexDirection: "row",
              alignItems: "center",
              gap: 13,
            }}
          >
            <View
              style={{
                width: 16,
                alignSelf: "stretch",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <View
                style={{
                  position: "absolute",
                  ...(i
                    ? { top: 0, bottom: "50%" }
                    : { top: "50%", bottom: 0 }),
                  borderLeftWidth: 2,
                  borderColor: c.muted,
                  borderStyle: "dotted",
                }}
              />
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: i ? 4 : 7,
                  borderWidth: 2,
                  borderColor: c.foreground,
                  backgroundColor: i ? c.primary : c.surface,
                }}
              />
            </View>
            <View
              style={{
                flex: 1,
                paddingVertical: 10,
                borderTopWidth: i ? 1 : 0,
                borderColor: c.border,
              }}
            >
              <Text style={{ fontSize: 12, color: c.muted }}>{label}</Text>
              <Text
                numberOfLines={2}
                style={{
                  fontFamily: "Poppins_500Medium",
                  fontSize: 15,
                  lineHeight: 21,
                  color: c.foreground,
                }}
              >
                {value ||
                  (international
                    ? i
                      ? "Address or NWC branch"
                      : "Choose an NWC office"
                    : i
                      ? "Where to?"
                      : "Where from?")}
              </Text>
            </View>
            <AppIcon
              name={value ? "pencil-outline" : "magnify"}
              color={c.muted}
              size={19}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
