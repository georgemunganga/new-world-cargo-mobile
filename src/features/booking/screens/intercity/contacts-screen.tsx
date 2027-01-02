import { validBookingContact } from "@/src/domain/booking/booking-validation";
import { bookingPhone } from "@/src/domain/auth/auth-flow";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { router } from "expo-router";
import {
  BookingScreen,
  BookingSection,
  FormField,
} from "@/src/features/booking/components/booking-ui";
import { intercitySteps } from "@/src/domain/booking/service-booking";
import { useBookingDraft } from "@/src/features/booking/state/booking-draft";

export default function IntercityContactsScreen() {
  const { intercityDraft, updateIntercityDraft } = useBookingDraft();
  const sender = intercityDraft.sender ?? { name: "", phone: "" };
  const receiver = intercityDraft.receiver ?? { name: "", phone: "" };
  return (
    <BookingScreen
      activeStep="contacts"
      serviceLabel="City-to-City"
      progressSteps={intercitySteps}
      title="Who is sending and receiving?"
      detail="We use these contacts for collection and delivery updates."
      continueLabel="Continue to collection"
      continueDisabled={
        !validBookingContact(sender, false) || !validBookingContact(receiver, false)
      }
      onContinue={() => router.push("/intercity/fulfilment" as never)}
    >
      <IntercityContactsFields {...{intercityDraft,updateIntercityDraft}} />
    </BookingScreen>
  );
}

export function IntercityContactsFields({intercityDraft,updateIntercityDraft}:Pick<ReturnType<typeof useBookingDraft>,"intercityDraft"|"updateIntercityDraft">){
  const { customer } = useCustomerAuth();
  const sender = intercityDraft.sender ?? { name: "", phone: "" };
  const receiver = intercityDraft.receiver ?? { name: "", phone: "" };
  return <>
      <BookingSection
        label={
          customer &&
          sender.name === customer.name &&
          sender.phone === customer.phone
            ? "Sender - Me (editable)"
            : "Sender"
        }
      >
        <FormField
          label="Name"
          icon="account-outline"
          value={sender.name}
          onContactPicked={(contact) =>
            updateIntercityDraft({
              sender: {
                ...sender,
                name: contact.name || sender.name,
                phone: contact.phone,
              },
            })
          }
          placeholder="Sender name"
          onChangeText={(name) =>
            updateIntercityDraft({ sender: { ...sender, name } })
          }
        />
        <FormField
          label="Phone"
          icon="phone-outline"
          keyboardType="phone-pad"
          value={sender.phone}
          blurError={
            !bookingPhone(sender.phone)
              ? "Enter 10 digits or a full number with the country code."
              : undefined
          }
          onContactPicked={(contact) =>
            updateIntercityDraft({
              sender: {
                ...sender,
                name: contact.name || sender.name,
                phone: contact.phone,
              },
            })
          }
          placeholder="Phone number"
          onChangeText={(phone) =>
            updateIntercityDraft({ sender: { ...sender, phone } })
          }
        />
      </BookingSection>
      <BookingSection label="Receiver">
        <FormField
          label="Name"
          icon="account-outline"
          value={receiver.name}
          onContactPicked={(contact) =>
            updateIntercityDraft({
              receiver: {
                ...receiver,
                name: contact.name || receiver.name,
                phone: contact.phone,
              },
            })
          }
          placeholder="Receiver name"
          onChangeText={(name) =>
            updateIntercityDraft({ receiver: { ...receiver, name } })
          }
        />
        <FormField
          label="Phone"
          icon="phone-outline"
          keyboardType="phone-pad"
          value={receiver.phone}
          blurError={
            !bookingPhone(receiver.phone)
              ? "Enter 10 digits or a full number with the country code."
              : undefined
          }
          onContactPicked={(contact) =>
            updateIntercityDraft({
              receiver: {
                ...receiver,
                name: contact.name || receiver.name,
                phone: contact.phone,
              },
            })
          }
          placeholder="Phone number"
          onChangeText={(phone) =>
            updateIntercityDraft({ receiver: { ...receiver, phone } })
          }
        />
      </BookingSection>
</>
}
