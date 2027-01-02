import { vehicleLabels } from "../local-vehicle";
import { VehicleArt } from "./vehicle-art";
import {
  importDestination,
  receivingBranches,
} from "@/src/domain/navigation/international-route";
import {
  importOffices,
  routeSuggestionToAddress,
  loadRouteReferenceData,
} from "@/src/infrastructure/maps/route-autocomplete";
import type { LocalDeliveryVehicle } from "@/src/domain/cargo";
import { useState, type ReactNode } from "react";
import { Keyboard, Text, TouchableOpacity, View } from "react-native";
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
type Field = "cargo" | "contacts" | "hub";
type Props = {
  service: "intercity" | "import";
  pickup?: Address;
  destination?: Address;
  overviewPoints?: Address[];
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
        borderColor: chosen ? c.primary : c.surfaceRaised,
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
        <View
          style={{
            width: 20,
            height: 20,
            backgroundColor: chosen ? c.primary : c.surface,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {chosen && <AppIcon name="check" color={c.brandNavy} size={15} />}
        </View>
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
  const issues = bookingIssues(service, draft);
  const cargoReady = !issues.some((i) => i.section === "cargo");
  const contactsReady = !issues.some((i) => i.section === "contacts");
  const focused = useIsFocused();
  const quoteEnabled = focused && routeReady && cargoReady && !field && !target;
  const pricing = useReviewedBookingQuote(
    service,
    draft,
    international ? updateImportDraft : updateIntercityDraft,
    quoteEnabled,
  );
  const price =
    quoteEnabled &&
    !pricing.loading &&
    !pricing.error &&
    draft.quote?.source === "server" &&
    draft.quote.breakdown?.pricingStatus !== "pending_operations_pricing"
      ? draft.quote.formattedTotal
      : undefined;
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
  const home =
    international &&
    importDraft.destinationAddress &&
    !importDraft.destinationBranchId;
  const missingHub = home && !importDraft.receivingHubBranchId;
  const invalidRoute = !routeReady && !routeMissing && !methodRequired;
  const action =
    routeMissing === "from"
      ? international
        ? "Choose origin office"
        : "Choose pickup"
      : routeMissing === "to"
        ? "Choose destination"
        : methodRequired
          ? "Choose air or sea"
          : invalidRoute
            ? missingHub
              ? "Choose receiving branch"
              : "Check locations"
            : !cargoReady
              ? "Add cargo"
              : !contactsReady
                ? "Add contact details"
                : edit
                  ? "Back to review"
                  : "Review" + (price ? "  \u00b7  " + price : "");
  function proceed() {
    if (routeMissing) return setTarget(routeMissing);
    if (missingHub) return setField("hub");
    if (invalidRoute) return setTarget("to");
    if (!cargoReady) return setField("cargo");
    if (!contactsReady) return setField("contacts");
    if (issues.length) return;
    if (edit && router.canGoBack()) router.back();
    else router.push(("/" + service + "/review") as never);
  }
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
      <BookingMapDrawerFrame
        planner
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
              (!contactsReady || !price) && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ textAlign: "center", color: c.foreground }}
                >
                  {price ||
                    (draft.quote?.breakdown?.pricingStatus ===
                    "pending_operations_pricing"
                      ? "Quote required before payment"
                      : "Price unavailable")}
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
        <View
          style={{
            borderRadius: 22,
            paddingHorizontal: 14,
            backgroundColor: c.surfaceRaised,
          }}
        >
          {(["from", "to"] as const).map((stop, i) => {
            const point = i ? destination : pickup;
            const label = international
              ? i
                ? "Receive in Zambia"
                : "Origin office"
              : i
                ? "Destination"
                : "Pickup";
            const value = point
              ? international && !i
                ? [importDraft.originCity, importDraft.originCountry]
                    .filter(Boolean)
                    .join(", ")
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
                          ? "Branch or home address"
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
        {invalidRoute && !missingHub && (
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
            row(
              "hub",
              "storefront-outline",
              importDraft.receivingHubCity
                ? "Via " + importDraft.receivingHubCity
                : "Choose receiving branch",
              importDraft.onwardDelivery === "local"
                ? "Local delivery \u00b7 " +
                    vehicleLabels[importDraft.onwardVehicle ?? "scooter"]
                : missingHub
                  ? "Required for delivery"
                  : "City-to-City delivery",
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
      {target && (
        <DeliverySheet
          title={
            international
              ? target === "from"
                ? "Choose origin office"
                : "Receive in Zambia"
              : target === "from"
                ? "Choose pickup"
                : "Choose destination"
          }
          height={720}
          onClose={() => setTarget(null)}
          footer={null}
        >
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
      )}
      {field === "hub" && importDraft.destinationAddress && (
        <ReceivingEditor
          address={importDraft.destinationAddress}
          close={() => setField(null)}
        />
      )}
      {field && field !== "hub" && (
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
      height={710}
      onClose={close}
      footer={
        <>
          {issue && !!Object.keys(changes).length && (
            <Text accessibilityRole="alert" style={{ color: c.error }}>
              {issue.message}
            </Text>
          )}
          <PrimaryButton
            label="Done"
            disabled={!!issue}
            onPress={() => {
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

function ReceivingEditor({
  address,
  close,
}: {
  address: Address;
  close: () => void;
}) {
  const c = useNwcColors();
  const { importDraft, updateImportDraft } = useBookingDraft();
  const offices = () =>
    receivingBranches(importOffices("to", "").map(routeSuggestionToAddress));
  const [branches, setBranches] = useState(offices);
  const [preferred, choose] = useState(importDraft.receivingHubBranchId);
  const [vehicle, setVehicle] = useState<LocalDeliveryVehicle>(
    importDraft.onwardVehicle ?? "scooter",
  );
  const patch = importDestination(address, branches, preferred);
  const local = patch.onwardDelivery === "local";
  const [loading, setLoading] = useState(false);
  return (
    <DeliverySheet
      title="Receiving branch"
      height={570}
      onClose={close}
      footer={
        <PrimaryButton
          label="Done"
          disabled={!patch.receivingHubBranchId}
          onPress={() => {
            updateImportDraft({
              ...patch,
              onwardVehicle: local ? vehicle : undefined,
            });
            close();
          }}
        />
      }
    >
      {!branches.length && (
        <TouchableOpacity
          disabled={loading}
          onPress={async () => {
            setLoading(true);
            await loadRouteReferenceData();
            setBranches(offices());
            setLoading(false);
          }}
          style={{ paddingVertical: 16 }}
        >
          <Text style={{ color: c.foreground }}>
            {loading
              ? "Loading branches..."
              : "No branches available. Tap to retry."}
          </Text>
        </TouchableOpacity>
      )}
      <Text style={{ color: c.muted }}>
        Branch locations on the map are approximate.
      </Text>
      {branches.map((o) => {
        const selected = o.branchId === patch.receivingHubBranchId;
        return (
          <TouchableOpacity
            key={o.branchId}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => choose(o.branchId)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingVertical: 12,
              minHeight: 54,
            }}
          >
            <AppIcon name="storefront-outline" color={c.foreground} />
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: c.foreground,
                  fontFamily: "Poppins_600SemiBold",
                }}
              >
                {o.label || o.city}
              </Text>
              <Text style={{ color: c.muted }}>{o.detail || o.city}</Text>
            </View>
            {selected && <AppIcon name="check" color={c.foreground} />}
          </TouchableOpacity>
        );
      })}
      {!!branches.length && (
        <Text
          style={{
            color: c.foreground,
            fontFamily: "Poppins_600SemiBold",
            paddingVertical: 10,
          }}
        >
          {local ? "Local delivery vehicle" : "City-to-City delivery"}
        </Text>
      )}
      {local && (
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
              <VehicleArt small vehicle={v} />
              <Text style={{ color: c.foreground, fontSize: 13 }}>
                {vehicleLabels[v]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </DeliverySheet>
  );
}
