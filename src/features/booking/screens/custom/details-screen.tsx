import { router } from "expo-router";
import { CargoItemsForm } from "@/src/features/booking/components/cargo-items-form";
import {
  BookingScreen,
  BookingSection,
  ChoiceTile,
  FormField,
  OptionalDetails,
} from "@/src/features/booking/components/booking-ui";
import { blankCargoItem, hasCompleteCargoItems } from "@/src/domain/booking/booking-cargo";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function CustomDetailsScreen() {
  const { customDraft, updateCustomDraft } = useBookingDraft();
  const items = customDraft.cargoItems?.length
    ? customDraft.cargoItems
    : [blankCargoItem()];
  return (
    <BookingScreen
      activeStep="details"
      serviceLabel="Custom Request"
      progressSteps={[
        { id: "route", label: "Route" },
        { id: "details", label: "Details" },
        { id: "review", label: "Review" },
      ]}
      title="What do you need moved?"
      detail="Tell us the type of request, then list the cargo."
      continueLabel="Review request"
      continueDisabled={
        !customDraft.requestType || !hasCompleteCargoItems(items)
      }
      onContinue={() => router.push("/custom/review" as never)}
    >
      <BookingSection>
        <ChoiceTile
          title="Special cargo"
          detail="An item needing a tailored plan."
          icon="package-variant-closed"
          selected={customDraft.requestType === "cargo"}
          onPress={() => updateCustomDraft({ requestType: "cargo" })}
        />
        <ChoiceTile
          title="Business movement"
          detail="A recurring or commercial route."
          icon="briefcase-outline"
          selected={customDraft.requestType === "business"}
          onPress={() => updateCustomDraft({ requestType: "business" })}
        />
        <ChoiceTile
          title="Other request"
          detail="Something that does not fit the usual service."
          icon="dots-horizontal-circle-outline"
          selected={customDraft.requestType === "other"}
          onPress={() => updateCustomDraft({ requestType: "other" })}
        />
      </BookingSection>
      <CargoItemsForm
        service="custom"
        items={items}
        description={customDraft.cargoDescription}
        photos={customDraft.cargoPhotos}
        supportingDocument={customDraft.supportingDocument}
        onChangeItems={(cargoItems) => updateCustomDraft({ cargoItems })}
        onChangeDescription={(cargoDescription) =>
          updateCustomDraft({ cargoDescription })
        }
        onChangePhotos={(cargoPhotos) => updateCustomDraft({ cargoPhotos })}
        onChangeSupportingDocument={(supportingDocument) =>
          updateCustomDraft({ supportingDocument })
        }
      />
      <OptionalDetails label="Add request details">
        <FormField
          label="Describe your request"
          icon="text-box-outline"
          placeholder="Optional cargo or timing information"
          value={customDraft.requestDetail ?? ""}
          onChangeText={(requestDetail) => updateCustomDraft({ requestDetail })}
          multiline
        />
      </OptionalDetails>
    </BookingScreen>
  );
}
