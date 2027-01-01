import { Text, View } from "react-native";
import { LocalContactFields } from "@/src/features/booking/components/local-contact-fields";
import { PickupScheduleControl } from "@/src/features/booking/components/pickup-schedule-control";
import { bookingIssues } from "@/src/domain/booking/booking-validation";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { localStopLabel } from "../../local-stop-label";
import { useLocalSearchParams, router, type Href } from "expo-router";
import { CargoItemsForm } from "@/src/features/booking/components/cargo-items-form";
import { BookingScreen } from "@/src/features/booking/components/booking-ui";
import { blankCargoItem } from "@/src/domain/booking/booking-cargo";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function LocalDeliveryParcelScreen() {
  const { fromReview } = useLocalSearchParams<{ fromReview?: string }>();
  const editingReview = fromReview === "1" && router.canGoBack();
  const { localDraft, updateLocalDraft, setBookingStep } = useBookingDraft();
  const items = localDraft.cargoItems?.length
    ? localDraft.cargoItems
    : [blankCargoItem()];
  const colors = useNwcColors();
  const issue = bookingIssues("local", localDraft).find((problem) =>
    editingReview ? problem.section === "cargo" : problem.section !== "route",
  );
  const continueBooking = () => {
    if (editingReview) {
      setBookingStep("review");
      router.back();
      return;
    }
    setBookingStep("review");
    router.push("/local-delivery/review" as Href);
  };
  return (
    <BookingScreen
      activeStep="parcel"
      title={editingReview ? "Your parcel" : "Delivery details"}
      detail={
        editingReview
          ? ""
          : [
              localStopLabel(localDraft.pickup),
              localStopLabel(localDraft.destination),
            ]
              .filter(Boolean)
              .join(" \u2192 ")
      }
      continueLabel={editingReview ? "Back to review" : "Review delivery"}
      onContinue={continueBooking}
      continueDisabled={!!issue}
    >
      <View style={{ gap: 8 }}>
        <Text
          style={{
            fontFamily: "Poppins_600SemiBold",
            fontSize: 15,
            color: colors.foreground,
          }}
        >
          What are you sending?
        </Text>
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
              quantity: cargoItems.reduce(
                (sum, item) => sum + item.quantity,
                0,
              ),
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
      </View>
      {!editingReview && (
        <>
          <LocalContactFields />
          <PickupScheduleControl
            value={
              localDraft.schedule === "scheduled"
                ? localDraft.scheduledAt
                : undefined
            }
            onChange={(scheduledAt) =>
              updateLocalDraft({
                schedule: scheduledAt ? "scheduled" : "as_soon_as_possible",
                scheduledAt,
                quote: undefined,
              })
            }
          />
        </>
      )}
      {issue &&
        (issue.section === "schedule" ||
          issue.field === "instructions" ||
          issue.field === "description") && (
          <Text accessibilityRole="alert" style={{ color: colors.error }}>
            {issue.message}
          </Text>
        )}
    </BookingScreen>
  );
}
