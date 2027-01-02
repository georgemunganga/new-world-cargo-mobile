import { LanePlanner } from "../../components/lane-planner";
import { bookingRouteReady } from "@/src/domain/booking/booking-validation";
import { LocalLocationPicker } from "@/src/features/navigation/maps/local-location-picker";
import { SecondaryButton } from "@/src/shared/ui/nwc-ui";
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
import { locationService } from "@/src/infrastructure/device/location-service";
import {
  nearestReceivingBranch,
  importDestination,
} from "@/src/domain/navigation/international-route";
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
  const setHome = (address: Address) => {
    manuallySelectedDestination.current = true;
    updateImportDraft(
      importDestination(
        address,
        importOffices("to", "").map(routeSuggestionToAddress),
      ),
    );
  };
  const current = useRef({ importDraft, updateImportDraft, toast });
  current.current = { importDraft, updateImportDraft, toast };
  const manuallySelectedDestination = useRef(false);
  useEffect(() => {
    let active = true;
    void loadRouteReferenceData()
      .then(async (offices) => {
        if (!active) return;
        setOfficeMapPoints(offices.map(routeSuggestionToAddress));
        if (
          current.current.importDraft.destinationCity ||
          manuallySelectedDestination.current
        )
          return;
        const location = await locationService.getCurrentLocation();
        if (
          !active ||
          manuallySelectedDestination.current ||
          current.current.importDraft.destinationCity
        )
          return;
        if (!location.ok) {
          current.current.toast.info(
            "Choose your receiving branch manually. Location is unavailable.",
          );
          return;
        }
        const branch = nearestReceivingBranch(
          offices.filter(
            (
              office,
            ): office is typeof office & {
              latitude: number;
              longitude: number;
            } =>
              Number.isFinite(office.latitude) &&
              Number.isFinite(office.longitude),
          ),
          location.value,
        );
        if (!branch) return;
        current.current.updateImportDraft({
          quote: undefined,
          destinationAddress: routeSuggestionToAddress(branch),
          destinationCity: branch.city,
          destinationBranchId: branch.branchId,
          destinationLatitude: branch.latitude,
          destinationLongitude: branch.longitude,
        });
        current.current.toast.info(
          `Nearest receiving branch selected: ${branch.label}. You can change it.`,
        );
      })
      .catch(() => {
        if (active)
          current.current.toast.info(
            "Could not detect your location. Choose a receiving branch.",
          );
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
              if (target === "to") manuallySelectedDestination.current = true;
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
            onManualEntryPress={async () => {
              manuallySelectedDestination.current = true;
              change(null);
              if (importDraft.destinationAddress)
                setHomeMapInitial(importDraft.destinationAddress);
              else
                try {
                  setHomeMapInitial(await locationService.getCurrentAddress());
                } catch {
                  setHomeMapInitial(undefined);
                }
              setHomeMapOpen(true);
            }}
            savedPlaces={
              <>
                {savedPlaces.map((place) => (
                  <SecondaryButton
                    key={place.id}
                    label={"Deliver to " + place.label}
                    onPress={() => {
                      setHome(savedPlaceToAddress(place));
                      change(null);
                    }}
                  />
                ))}
              </>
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
