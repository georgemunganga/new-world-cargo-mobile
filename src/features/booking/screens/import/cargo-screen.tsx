import { router } from "expo-router";
import { CargoItemsForm } from "@/src/features/booking/components/cargo-items-form";
import { BookingScreen } from "@/src/features/booking/components/booking-ui";
import { blankCargoItem, hasCompleteCargoItems } from "@/src/domain/booking/booking-cargo";
import { importSteps } from "@/src/domain/booking/service-booking";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function ImportCargoScreen() {
  const { importDraft, updateImportDraft } = useBookingDraft();
  const items = importDraft.cargoItems?.length
    ? importDraft.cargoItems
    : [blankCargoItem()];
  return (
    <BookingScreen
      activeStep="cargo"
      serviceLabel="International Imports"
      progressSteps={importSteps}
      title="Tell us about the cargo"
      detail="Add items and a supplier document if you have one."
      continueLabel="Continue to receiver"
      continueDisabled={!hasCompleteCargoItems(items)}
      onContinue={() => router.push("/import/consignee" as never)}
    >
      <ImportCargoFields {...{importDraft,updateImportDraft}} />
    </BookingScreen>
  );
}

export function ImportCargoFields({importDraft,updateImportDraft}:Pick<ReturnType<typeof useBookingDraft>,"importDraft"|"updateImportDraft">){
  const items = importDraft.cargoItems?.length
    ? importDraft.cargoItems
    : [blankCargoItem()];
  return <>
      <CargoItemsForm
        service="import"
        items={items}
        description={importDraft.cargoDescription}
        photos={importDraft.cargoPhotos}
        supportingDocument={importDraft.supportingDocument}
        onChangeItems={(cargoItems) =>
          updateImportDraft({
            cargoItems,
            cargoCategory: cargoItems[0]?.name.trim()
              ? "cargo_items"
              : undefined,
            quantity: cargoItems.reduce((sum, item) => sum + item.quantity, 0),
          })
        }
        onChangeDescription={(cargoDescription) =>
          updateImportDraft({ cargoDescription })
        }
        onChangePhotos={(cargoPhotos) => updateImportDraft({ cargoPhotos })}
        onChangeSupportingDocument={(supportingDocument) =>
          updateImportDraft({ supportingDocument })
        }
      />
</>
}
