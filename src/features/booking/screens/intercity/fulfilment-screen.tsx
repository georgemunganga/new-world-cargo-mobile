import { router } from "expo-router";
import {
  BookingScreen,
  BookingSection,
  ChoiceTile,
} from "@/src/features/booking/components/booking-ui";
import { intercitySteps } from "@/src/domain/booking/service-booking";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function IntercityFulfilmentScreen() {
  const { intercityDraft, updateIntercityDraft } = useBookingDraft();
  return (
    <BookingScreen
      activeStep="fulfilment"
      serviceLabel="City-to-City"
      progressSteps={intercitySteps}
      title="How should it be collected?"
      detail="Choose a simple collection option. Delivery availability is confirmed with your quote."
      continueLabel="Review shipment"
      continueDisabled={intercityDraft.fulfilment !== "collection" && intercityDraft.fulfilment !== "door_delivery"}
      onContinue={() => {
        updateIntercityDraft({schedule:"next_available"});
        router.push("/intercity/review" as never);
      }}
    >
      <BookingSection>
        <ChoiceTile
          title="Collection point"
          detail="Sender or receiver uses a Newworld Cargo branch."
          icon="storefront-outline"
          selected={intercityDraft.fulfilment === "collection"}
          onPress={() => updateIntercityDraft({ fulfilment: "collection" })}
        />
        <ChoiceTile
          title="Door delivery"
          detail="Arrange collection or delivery to the supplied address."
          icon="home-variant-outline"
          selected={intercityDraft.fulfilment === "door_delivery"}
          onPress={() => updateIntercityDraft({ fulfilment: "door_delivery" })}
        />
      </BookingSection>
    </BookingScreen>
  );
}
