import { SavedStops } from "../../components/saved-stops";
import { useAddressBook } from "@/src/features/account/hooks/use-address-book";
import { savedPlaceToAddress } from "@/src/domain/booking/account-directory-booking";
import { LanePlanner } from "../../components/lane-planner";
import { bookingRouteReady } from "@/src/domain/booking/booking-validation";
import { useState } from "react";
import { LocalLocationPicker } from "@/src/features/navigation/maps/local-location-picker";
import { routeSuggestionToAddress } from "@/src/infrastructure/maps/route-autocomplete";
import { RouteEntryCard } from "@/src/features/booking/components/route-entry-card";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";
import type { Address } from "@/src/domain/cargo";

function cityAddress(
  city?: string,
  branchId?: string,
  fallback = "",
  latitude?: number,
  longitude?: number,
): Address | undefined {
  if (!city) return undefined;
  return {
    city,
    area: city,
    detail: city,
    label: fallback || city,
    branchId,
    latitude,
    longitude,
  };
}

export default function IntercityRouteScreen() {
  const { savedPlaces } = useAddressBook();
  const { intercityDraft, updateIntercityDraft } = useBookingDraft();
  const [target, setTarget] = useState<"pickup" | "destination" | null>(null);
  const [mapInitial, setMapInitial] = useState<Address>();
  const openMap = (next: "pickup" | "destination", current = false) => {
    const selected =
      next === "pickup"
        ? intercityDraft.originAddress
        : intercityDraft.destinationAddress;
    setMapInitial(current || selected?.branchId ? undefined : selected);
    setTarget(next);
  };
  const ready = bookingRouteReady("intercity", intercityDraft);

  return (
    <>
      <LanePlanner
        service="intercity"
        pickup={
          intercityDraft.originAddress ??
          cityAddress(
            intercityDraft.originCity,
            intercityDraft.originBranchId,
            "Origin city",
            intercityDraft.originLatitude,
            intercityDraft.originLongitude,
          )
        }
        destination={
          intercityDraft.destinationAddress ??
          cityAddress(
            intercityDraft.destinationCity,
            intercityDraft.destinationBranchId,
            "Destination city",
            intercityDraft.destinationLatitude,
            intercityDraft.destinationLongitude,
          )
        }
        routeReady={ready}
      >
        {(editingTarget, change) => (
          <RouteEntryCard
            savedPlaces={
              <SavedStops
                places={savedPlaces}
                select={(place) => {
                  const address = savedPlaceToAddress(place);
                  change(null);
                  if (address.latitude == null || address.longitude == null) {
                    openMap(
                      editingTarget === "from" ? "pickup" : "destination",
                      true,
                    );
                    return;
                  }
                  updateIntercityDraft(
                    editingTarget === "from"
                      ? {
                          originAddress: address,
                          originCity: address.city,
                          originBranchId: undefined,
                          originLatitude: address.latitude,
                          originLongitude: address.longitude,
                          quote: undefined,
                        }
                      : {
                          destinationAddress: address,
                          destinationCity: address.city,
                          destinationBranchId: undefined,
                          destinationLatitude: address.latitude,
                          destinationLongitude: address.longitude,
                          fulfilment: "door_delivery",
                          quote: undefined,
                        },
                  );
                }}
              />
            }
            editingTarget={editingTarget}
            onActiveTargetChange={change}
            scope="intercity"
            from={{
              value:
                intercityDraft.originAddress?.detail ??
                intercityDraft.originCity ??
                "",
              detail: intercityDraft.originBranchId
                ? "Selected branch"
                : "Any address in Zambia",
            }}
            to={{
              value:
                intercityDraft.destinationAddress?.detail ??
                intercityDraft.destinationCity ??
                "",
              detail: intercityDraft.destinationBranchId
                ? "Selected branch"
                : "Home, work, or a branch",
            }}
            onSuggestionSelect={(target, suggestion) =>
              target === "from"
                ? updateIntercityDraft({
                    originAddress: routeSuggestionToAddress(suggestion),
                    quote: undefined,
                    originCity: suggestion.city,
                    originBranchId: suggestion.branchId,
                    originLatitude: suggestion.latitude,
                    originLongitude: suggestion.longitude,
                  })
                : updateIntercityDraft({
                    fulfilment: suggestion.branchId
                      ? "collection"
                      : "door_delivery",
                    destinationAddress: routeSuggestionToAddress(suggestion),
                    quote: undefined,
                    destinationCity: suggestion.city,
                    destinationBranchId: suggestion.branchId,
                    destinationLatitude: suggestion.latitude,
                    destinationLongitude: suggestion.longitude,
                  })
            }
            onManualEntryPress={(next, current) => {
              change(null);
              openMap(next === "from" ? "pickup" : "destination", current);
            }}
            manualEntryLabel="Use map"
            accessibilityHint="Set pickup and delivery addresses anywhere in Zambia"
          />
        )}
      </LanePlanner>
      {target ? (
        <LocalLocationPicker
          city={{
            city: mapInitial?.city || "Lusaka",
            latitude: mapInitial?.latitude ?? -15.3875,
            longitude: mapInitial?.longitude ?? 28.3228,
          }}
          restrictToCity={false}
          initial={mapInitial}
          startAtCurrentLocation={!mapInitial}
          target={target}
          otherStop={
            target === "pickup"
              ? intercityDraft.destinationAddress
              : intercityDraft.originAddress
          }
          onClose={() => setTarget(null)}
          onConfirm={(address) => {
            updateIntercityDraft(
              target === "pickup"
                ? {
                    originAddress: address,
                    originCity: address.city,
                    originBranchId: address.branchId,
                    originLatitude: address.latitude,
                    originLongitude: address.longitude,
                    quote: undefined,
                  }
                : {
                    fulfilment: "door_delivery",
                    destinationAddress: address,
                    destinationCity: address.city,
                    destinationBranchId: address.branchId,
                    destinationLatitude: address.latitude,
                    destinationLongitude: address.longitude,
                    quote: undefined,
                  },
            );
            setTarget(null);
          }}
        />
      ) : null}
    </>
  );
}
