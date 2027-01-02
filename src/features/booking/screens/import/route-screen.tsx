import {
  locationService,
  type DeviceLocation,
} from "@/src/infrastructure/device/location-service";
import { LanePlanner } from "../../components/lane-planner";
import { bookingRouteReady } from "@/src/domain/booking/booking-validation";
import { LocalLocationPicker } from "@/src/features/navigation/maps/local-location-picker";
import { SavedStops } from "../../components/saved-stops";
import { useAddressBook } from "@/src/features/account/hooks/use-address-book";
import { savedPlaceToAddress } from "@/src/domain/booking/account-directory-booking";
import { useEffect, useRef, useState } from "react";
import { RouteEntryCard } from "@/src/features/booking/components/route-entry-card";
import {
  importOffices,
  loadRouteReferenceData,
  routeSuggestionToAddress,
} from "@/src/infrastructure/maps/route-autocomplete";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";
import type { Address } from "@/src/domain/cargo";

import { importDestination } from "@/src/domain/navigation/international-route";
import { useAppToast } from "@/src/shared/ui/app-toast";

function laneAddress(
  city?: string,
  country?: string,
  branchId?: string,
  latitude?: number,
  longitude?: number,
): Address | undefined {
  if (!city) return undefined;
  return {
    city,
    area: country || city,
    detail: city,
    label: country ? `${city}, ${country}` : city,
    branchId,
    latitude,
    longitude,
  };
}

export default function ImportRouteScreen() {
  const { importDraft, updateImportDraft } = useBookingDraft();
  const [officeMapPoints, setOfficeMapPoints] = useState<Address[]>([]);
  const toast = useAppToast();
  const { savedPlaces } = useAddressBook();
  const [homeMapOpen, setHomeMapOpen] = useState(false);
  const [homeMapInitial, setHomeMapInitial] = useState<Address>();
  const [nearby, setNearby] = useState<DeviceLocation>();
  const [requestedDoor, setDoor] = useState(false);
  const door = importDraft.destinationCity
    ? !importDraft.destinationBranchId
    : requestedDoor;
  const previous = useRef<{ branch?: Address; door?: Address }>({});
  const branches = () => importOffices("to", "").map(routeSuggestionToAddress);
  const lastVehicle = useRef(importDraft.onwardVehicle);
  const setHome = (address: Address) => {
    const old = importDraft.destinationAddress;
    if (old) previous.current[old.branchId ? "branch" : "door"] = old;
    if (importDraft.onwardVehicle)
      lastVehicle.current = importDraft.onwardVehicle;
    const patch = importDestination(address, branches());
    if (patch.onwardDelivery === "local" && lastVehicle.current)
      patch.onwardVehicle = lastVehicle.current;
    setDoor(!address.branchId);
    updateImportDraft(patch);
  };
  const switchDelivery = (next: boolean) => {
    const cached = previous.current[next ? "door" : "branch"];
    if (cached) setHome(cached);
    else if (!importDraft.destinationCity) setDoor(next);
    return !!cached;
  };
  useEffect(() => {
    let active = true;
    void locationService.recentPosition().then((pos) => {
      if (active) setNearby(pos);
    });
    void loadRouteReferenceData().then((offices) => {
      if (active) setOfficeMapPoints(offices.map(routeSuggestionToAddress));
    });
    return () => {
      active = false;
    };
  }, []);
  const needsHub =
    !!importDraft.destinationAddress &&
    !importDraft.destinationBranchId &&
    !importDraft.receivingHubBranchId;
  useEffect(() => {
    if (!needsHub || !officeMapPoints.length || !importDraft.destinationAddress)
      return;
    const patch = importDestination(
      importDraft.destinationAddress,
      importOffices("to", "").map(routeSuggestionToAddress),
    );
    if (patch.receivingHubBranchId) updateImportDraft(patch);
  }, [needsHub, officeMapPoints, importDraft.destinationAddress]);
  const ready = !needsHub && bookingRouteReady("import", importDraft);
  return (
    <>
      <LanePlanner
        service="import"
        door={door}
        switchDelivery={switchDelivery}
        retryDelivery={async () => {
          await loadRouteReferenceData();
          if (importDraft.destinationAddress) {
            const patch = importDestination(
              importDraft.destinationAddress,
              branches(),
            );
            if (patch.receivingHubBranchId) updateImportDraft(patch);
            else
              toast.info(
                "Delivery is unavailable here right now. Try another address or collect at a branch.",
              );
          }
        }}
        pickup={laneAddress(
          importDraft.originCity,
          importDraft.originCountry,
          importDraft.originBranchId,
          importDraft.originLatitude,
          importDraft.originLongitude,
        )}
        destination={
          importDraft.destinationAddress ??
          laneAddress(
            importDraft.destinationCity,
            "Zambia",
            importDraft.destinationBranchId,
            importDraft.destinationLatitude,
            importDraft.destinationLongitude,
          )
        }
        overviewPoints={officeMapPoints}
        routeReady={ready}
      >
        {(editingTarget, change) => (
          <RouteEntryCard
            key={door ? "door" : "branch"}
            nearby={nearby}
            editingTarget={editingTarget}
            onActiveTargetChange={change}
            scope="import"
            requireBranch="origin"
            from={{
              value: importDraft.originCity ?? "",
              detail:
                importDraft.originCountry ??
                "Select a Newworld Cargo origin office",
            }}
            to={{
              value:
                importDraft.destinationAddress?.detail ??
                importDraft.destinationCity ??
                "",
              detail: importDraft.destinationBranchId
                ? "Selected receiving branch"
                : "Select a Zambia home address or receiving branch",
            }}
            onSuggestionSelect={(target, suggestion) => {
              return target === "from"
                ? updateImportDraft({
                    quote: undefined,
                    originCountry:
                      suggestion.country ?? importDraft.originCountry,
                    originCity: suggestion.city,
                    originBranchId: suggestion.branchId,
                    originLatitude: suggestion.latitude,
                    originLongitude: suggestion.longitude,
                  })
                : setHome(routeSuggestionToAddress(suggestion));
            }}
            accessibilityHint="Choose an origin office and destination"
            onManualEntryPress={(_, current) => {
              change(null);
              setHomeMapInitial(
                current || importDraft.destinationBranchId
                  ? undefined
                  : importDraft.destinationAddress,
              );
              setHomeMapOpen(true);
            }}
            savedPlaces={
              <SavedStops
                places={savedPlaces}
                select={(place) => {
                  const address = savedPlaceToAddress(place);
                  change(null);
                  if (address.latitude == null || address.longitude == null) {
                    setHomeMapInitial(undefined);
                    setHomeMapOpen(true);
                    toast.info("Confirm this saved place on the map.");
                  } else setHome(address);
                }}
              />
            }
          />
        )}
      </LanePlanner>
      {homeMapOpen ? (
        <LocalLocationPicker
          city={{
            city: homeMapInitial?.city || "Lusaka",
            latitude: homeMapInitial?.latitude ?? -15.3875,
            longitude: homeMapInitial?.longitude ?? 28.3228,
          }}
          restrictToCity={false}
          initial={homeMapInitial}
          startAtCurrentLocation={!homeMapInitial}
          target="destination"
          onClose={() => setHomeMapOpen(false)}
          onConfirm={(address) => {
            setHome(address);
            setHomeMapOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
