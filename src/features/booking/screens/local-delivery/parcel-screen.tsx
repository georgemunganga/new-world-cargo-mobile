import { useLocalSearchParams, router, type Href } from "expo-router";
import { CargoItemsForm } from "@/src/features/booking/components/cargo-items-form";
import { BookingScreen } from "@/src/features/booking/components/booking-ui";
import {
  blankCargoItem,
  hasCompleteCargoItems,
} from "@/src/domain/booking/booking-cargo";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function LocalDeliveryParcelScreen() {
  const { fromReview } = useLocalSearchParams<{ fromReview?: string }>();
  const editingReview = fromReview === "1" && router.canGoBack();
  const { localDraft, updateLocalDraft, setBookingStep } = useBookingDraft();
  const items = localDraft.cargoItems?.length
    ? localDraft.cargoItems
    : [blankCargoItem()];
  const continueBooking = () => {
    if (editingReview) {
      setBookingStep("review");
      router.back();
      return;
    }
    setBookingStep("contacts");
    router.push("/local-delivery/contacts" as Href);
  };
  return (
    <BookingScreen
      activeStep="parcel"
      title="What are you sending?"
      detail="Add each item and its quantity."
      continueLabel={editingReview ? "Back to review" : "Continue to contacts"}
      onContinue={continueBooking}
      continueDisabled={!hasCompleteCargoItems(items)}
    >
      <CargoItemsForm
        service="local"
        items={items}
        description={localDraft.cargoDescription}
        photos={localDraft.cargoPhotos}
        supportingDocument={localDraft.supportingDocument}
        onChangeItems={(cargoItems) =>
          updateLocalDraft({
            cargoItems,
            parcelCategory: cargoItems[0]?.name.trim()
              ? "cargo_items"
              : undefined,
            parcelDescription: cargoItems[0]?.name,
            quantity: cargoItems.reduce((sum, item) => sum + item.quantity, 0),
          })
        }
        onChangeDescription={(cargoDescription) =>
          updateLocalDraft({ cargoDescription })
        }
        onChangePhotos={(cargoPhotos) => updateLocalDraft({ cargoPhotos })}
        onChangeSupportingDocument={(supportingDocument) =>
          updateLocalDraft({ supportingDocument })
        }
      />
    </BookingScreen>
  );
}
