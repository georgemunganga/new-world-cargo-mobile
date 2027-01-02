import { useState } from "react";
import { Keyboard } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { PrimaryButton } from "@/src/shared/ui/nwc-ui";
import { blankCargoItem } from "@/src/domain/booking/booking-cargo";
import {
  cargoIssues,
  validBookingContact,
  completeBookingAddress,
} from "@/src/domain/booking/booking-validation";
import type { Address, CustomRequestDraft } from "@/src/domain/cargo";
import { customRequestEditChoices } from "../../booking-review-edits";
import { CargoItemsForm } from "../../components/cargo-items-form";
import { ChoiceTile, FormField } from "../../components/booking-ui";
import { DeliverySheet } from "../../components/local-order-editor";
import { useBookingDraft } from "../../state/booking-draft";

const titles = {
  request: "Request type",
  cargo: "What are you sending?",
  contact: "Contact details",
};
export type Field = keyof typeof titles;
export function CustomEditor({
  field,
  close,
}: {
  field: Field;
  close: () => void;
}) {
  const { customDraft, updateCustomDraft } = useBookingDraft();
  const [draft, setDraft] = useState(customDraft);
  const change = (patch: Partial<CustomRequestDraft>) =>
    setDraft((prev) => ({ ...prev, ...patch }));
  const contact = draft.contact ?? { name: "", phone: "" };
  const c = useNwcColors();
  const [attempted, attempt] = useState(false);
  const error =
    field === "cargo"
      ? cargoIssues(draft.cargoItems)[0]?.message ||
        ((draft.cargoDescription?.length ?? 0) > 4000
          ? "Shorten your cargo note."
          : "")
      : field === "contact"
        ? !validBookingContact(contact, false)
          ? !contact.name.trim() ? "Enter the contact name." : "Enter the full phone number, including the country code (for example, +44)."
          : ""
        : !customRequestEditChoices.some((o) => o.id === draft.requestType)
          ? "Choose a request type."
          : (draft.requestDetail?.length ?? 0) > 4000
            ? "Shorten your request details."
            : "";
  function save() {
    if (error) {
      attempt(true);
      return;
    }
    Keyboard.dismiss();
    updateCustomDraft({ ...draft, quote: undefined });
    close();
  }
  return (
    <DeliverySheet
      title={titles[field]}
      height={field === "contact" ? 380 : field === "request" ? 560 : 590}
      allowTallCompact={field === "request"}
      onClose={close}
      footer={
        <>
          {(attempted ||
            (field === "contact" &&
              !!contact.phone &&
              contact.phone === customDraft.contact?.phone)) &&
            !!error && (
              <Text accessibilityRole="alert" style={{ color: c.error }}>
                {error}
              </Text>
            )}
          <PrimaryButton label="Done" onPress={save} />
        </>
      }
    >
      {field === "request" ? (
        <>
          {customRequestEditChoices.map((o) => (
            <ChoiceTile
              key={o.id}
              {...o}
              selected={draft.requestType === o.id}
              onPress={() => change({ requestType: o.id })}
            />
          ))}
          <FormField
            label="Special instructions (optional)"
            icon="text-box-outline"
            placeholder="What you need, timing or instructions for each stop"
            value={draft.requestDetail ?? ""}
            multiline
            maxLength={4000}
            onChangeText={(requestDetail) => change({ requestDetail })}
          />
        </>
      ) : field === "cargo" ? (
        <CargoItemsForm
          service="custom"
          items={
            draft.cargoItems?.length ? draft.cargoItems : [blankCargoItem()]
          }
          description={draft.cargoDescription}
          photos={draft.cargoPhotos}
          supportingDocument={draft.supportingDocument}
          onChangeItems={(cargoItems) => change({ cargoItems })}
          onChangeDescription={(cargoDescription) =>
            change({ cargoDescription })
          }
          onChangePhotos={(cargoPhotos) => change({ cargoPhotos })}
          onChangeSupportingDocument={(supportingDocument) =>
            change({ supportingDocument })
          }
        />
      ) : (
        <>
          <FormField
            label="Name"
            icon="account-outline"
            placeholder="Contact name"
            value={contact.name}
            onChangeText={(name) => change({ contact: { ...contact, name } })}
            onContactPicked={(person) => change({ contact: person })}
          />
          <FormField
            label="Phone"
            icon="phone-outline"
            placeholder="Phone with country code"
            keyboardType="phone-pad"
            value={contact.phone}
            onChangeText={(phone) => change({ contact: { ...contact, phone } })}
            onContactPicked={(person) => change({ contact: person })}
          />
        </>
      )}
    </DeliverySheet>
  );
}

export function ManualStop({
  pickup,
  initial,
  choose,
  close,
}: {
  pickup: boolean;
  initial?: Address;
  choose: (address: Address) => void;
  close: () => void;
}) {
  const [point, set] = useState({
    city: initial?.city ?? "",
    area: initial?.area ?? "",
    detail: initial?.detail ?? "",
  });
  return (
    <DeliverySheet
      title={pickup ? "Enter pickup" : "Enter destination"}
      height={470}
      onClose={close}
      footer={
        <PrimaryButton
          label="Use address"
          disabled={!completeBookingAddress(point)}
          onPress={() => {
            Keyboard.dismiss();
            choose(
              initial &&
                initial.city === point.city &&
                initial.area === point.area &&
                initial.detail === point.detail
                ? initial
                : point,
            );
          }}
        />
      }
    >
      <FormField
        label="City"
        icon="map-marker-outline"
        placeholder="City or town, country"
        value={point.city}
        maxLength={120}
        onChangeText={(city) => set({ ...point, city })}
      />
      <FormField
        label="Area"
        icon="map-marker-outline"
        placeholder="District or suburb"
        value={point.area}
        maxLength={255}
        onChangeText={(area) => set({ ...point, area })}
      />
      <FormField
        label="Address or landmark"
        icon="map-marker"
        placeholder="Street, building or landmark"
        value={point.detail}
        maxLength={600}
        onChangeText={(detail) => set({ ...point, detail })}
      />
    </DeliverySheet>
  );
}
