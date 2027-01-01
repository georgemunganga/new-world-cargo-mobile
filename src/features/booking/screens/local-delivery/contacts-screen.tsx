import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { isValidPhoneInput } from "@/src/domain/auth/auth-flow";
import { useLocalSearchParams, router, type Href } from "expo-router";
import {
  BookingScreen,
  BookingSection,
  FormField,
  OptionalDetails,
} from "@/src/features/booking/components/booking-ui";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";
import { recipientToBookingContact } from "@/src/domain/booking/account-directory-booking";
import { useAddressBook } from "@/src/features/account/hooks/use-address-book";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { isContactsReady } from "@/src/domain/booking/booking-progress";

export default function LocalDeliveryContactsScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { fromReview } = useLocalSearchParams<{ fromReview?: string }>();
  const editingReview = fromReview === "1" && router.canGoBack();
  const { localDraft, updateLocalDraft, setBookingStep } = useBookingDraft();
  const { recipients } = useAddressBook();
  const sender = localDraft.sender ?? { name: "", phone: "" };
  const receiver = localDraft.receiver ?? { name: "", phone: "" };
  const ready =
    isContactsReady({ ...localDraft, sender, receiver }) &&
    isValidPhoneInput(sender.phone) &&
    isValidPhoneInput(receiver.phone) &&
    Boolean(sender.name.trim() && receiver.name.trim());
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
      activeStep="contacts"
      title="Delivery contacts"
      detail="Who should the driver call at each stop?"
      continueLabel={editingReview ? "Back to review" : "Review delivery"}
      onContinue={continueBooking}
      continueDisabled={!ready}
    >
      <BookingSection label="Sender">
        <FormField
          label="Your name"
          icon="account-outline"
          placeholder="Full name"
          value={sender.name}
          onContactPicked={(contact) =>
            updateLocalDraft({
              sender: {
                ...sender,
                name: contact.name || sender.name,
                phone: contact.phone,
              },
            })
          }
          onChangeText={(name) =>
            updateLocalDraft({ sender: { ...sender, name } })
          }
        />
        <FormField
          label="Your phone number"
          icon="phone-outline"
          placeholder="+260 …"
          keyboardType="phone-pad"
          value={sender.phone}
          blurError={
            !isValidPhoneInput(sender.phone)
              ? "Enter a 10-digit local number or use +260."
              : undefined
          }
          onContactPicked={(contact) =>
            updateLocalDraft({
              sender: {
                ...sender,
                name: contact.name || sender.name,
                phone: contact.phone,
              },
            })
          }
          onChangeText={(phone) =>
            updateLocalDraft({ sender: { ...sender, phone } })
          }
        />
      </BookingSection>
      <BookingSection label="Receiver">
        {recipients.length > 0 ? (
          <>
            <View style={styles.recipientHeader}>
              <Text style={styles.savedLabel}>Saved recipients</Text>
              <Text style={styles.savedHint}>Optional</Text>
            </View>
            <View style={styles.recipientChips}>
              {recipients.slice(0, 3).map((recipient) => (
                <TouchableOpacity
                  key={recipient.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${recipient.label} as recipient`}
                  onPress={() =>
                    updateLocalDraft({
                      receiver: recipientToBookingContact(recipient),
                    })
                  }
                  style={[styles.recipientChip, minimumTouchTarget]}
                >
                  <Text style={styles.recipientChipText}>
                    {recipient.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : null}
        <FormField
          label="Receiver name"
          icon="account-outline"
          placeholder="Full name"
          value={receiver.name}
          onContactPicked={(contact) =>
            updateLocalDraft({
              receiver: {
                ...receiver,
                name: contact.name || receiver.name,
                phone: contact.phone,
              },
            })
          }
          onChangeText={(name) =>
            updateLocalDraft({ receiver: { ...receiver, name } })
          }
        />
        <FormField
          label="Receiver phone number"
          icon="phone-outline"
          placeholder="+260 …"
          keyboardType="phone-pad"
          value={receiver.phone}
          blurError={
            !isValidPhoneInput(receiver.phone)
              ? "Enter a 10-digit local number or use +260."
              : undefined
          }
          onContactPicked={(contact) =>
            updateLocalDraft({
              receiver: {
                ...receiver,
                name: contact.name || receiver.name,
                phone: contact.phone,
              },
            })
          }
          onChangeText={(phone) =>
            updateLocalDraft({ receiver: { ...receiver, phone } })
          }
        />
      </BookingSection>
      <OptionalDetails label="Add delivery instructions">
        <FormField
          label="Instructions"
          icon="note-text-outline"
          placeholder="Entrance, landmark, or call on arrival"
          value={localDraft.deliveryInstructions ?? ""}
          onChangeText={(deliveryInstructions) =>
            updateLocalDraft({ deliveryInstructions })
          }
          multiline
        />
      </OptionalDetails>
    </BookingScreen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    recipientHeader: {
      marginBottom: -4,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    savedLabel: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    savedHint: {
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    recipientChips: {
      minHeight: 44,
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 7,
      marginBottom: 2,
    },
    recipientChip: {
      minHeight: 44,
      paddingHorizontal: 10,
      borderRadius: buttonRadius,
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceNavyTint,
    },
    recipientChipText: {
      color: nwcColors.foreground,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_700Bold",
    },
  });
