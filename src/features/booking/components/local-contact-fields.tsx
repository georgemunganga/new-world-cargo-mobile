import { bookingPhone } from "@/src/domain/auth/auth-flow";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import {
  BookingSection,
  FormField,
} from "@/src/features/booking/components/booking-ui";
import type { LocalDeliveryDraft } from "@/src/domain/cargo";
import { recipientToBookingContact } from "@/src/domain/booking/account-directory-booking";
import { useAddressBook } from "@/src/features/account/hooks/use-address-book";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";

export function LocalContactFields({
  field,
  localDraft,
  updateLocalDraft,
}: {
  field: "sender" | "receiver" | "instructions";
  localDraft: LocalDeliveryDraft;
  updateLocalDraft: (patch: Partial<LocalDeliveryDraft>) => void;
}) {
  const styles = createThemedStyles_styles(useNwcColors());

  const { recipients } = useAddressBook();
  const sender = localDraft.sender ?? { name: "", phone: "" };
  const receiver = localDraft.receiver ?? { name: "", phone: "" };
  return (
    <>
      {field === "sender" && (
        <BookingSection>
          <FormField
            label="Sender name"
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
            label="Sender phone number"
            icon="phone-outline"
            placeholder="10 digits or +260"
            keyboardType="phone-pad"
            value={sender.phone}
            blurError={
              !bookingPhone(sender.phone, true)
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
      )}
      {field === "receiver" && (
        <BookingSection>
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
            placeholder="10 digits or +260"
            keyboardType="phone-pad"
            value={receiver.phone}
            blurError={
              !bookingPhone(receiver.phone, true)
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
      )}
      {field === "instructions" && (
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
      )}
    </>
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
