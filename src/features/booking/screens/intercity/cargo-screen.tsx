import { router } from "expo-router";
import { CargoItemsForm } from "@/src/features/booking/components/cargo-items-form";
import { BookingScreen } from "@/src/features/booking/components/booking-ui";
import { blankCargoItem, hasCompleteCargoItems } from "@/src/domain/booking/booking-cargo";
import { intercitySteps } from "@/src/domain/booking/service-booking";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function IntercityCargoScreen() {
  const { intercityDraft, updateIntercityDraft } = useBookingDraft();
  const items = intercityDraft.cargoItems?.length
    ? intercityDraft.cargoItems
    : [blankCargoItem()];
  return (
    <BookingScreen
      activeStep="cargo"
      serviceLabel="City-to-City"
      progressSteps={intercitySteps}
      title="Tell us about the cargo"
      detail="List items and add proof only when it is useful."
      continueLabel="Continue to contacts"
      continueDisabled={!hasCompleteCargoItems(items)}
      onContinue={() => router.push("/intercity/contacts" as never)}
    >
      <IntercityCargoFields {...{intercityDraft,updateIntercityDraft}} />
    </BookingScreen>
  );
}

export function IntercityCargoFields({intercityDraft,updateIntercityDraft}:Pick<ReturnType<typeof useBookingDraft>,"intercityDraft"|"updateIntercityDraft">){
  const items = intercityDraft.cargoItems?.length
    ? intercityDraft.cargoItems
    : [blankCargoItem()];
  return <>
      <CargoItemsForm
        service="intercity"
        items={items}
        description={intercityDraft.cargoDescription}
        photos={intercityDraft.cargoPhotos}
        supportingDocument={intercityDraft.supportingDocument}
        onChangeItems={(cargoItems) =>
          updateIntercityDraft({
            cargoItems,
            cargoCategory: cargoItems[0]?.name.trim()
              ? "cargo_items"
              : undefined,
            quantity: cargoItems.reduce((sum, item) => sum + item.quantity, 0),
          })
        }
        onChangeDescription={(cargoDescription) =>
          updateIntercityDraft({ cargoDescription })
        }
        onChangePhotos={(cargoPhotos) => updateIntercityDraft({ cargoPhotos })}
        onChangeSupportingDocument={(supportingDocument) =>
          updateIntercityDraft({ supportingDocument })
        }
      />
</>
}
