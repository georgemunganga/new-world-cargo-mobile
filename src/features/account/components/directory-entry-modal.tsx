import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { ContactPickerAction } from "@/src/features/forms/contact-picker-action";
import { MobileInput } from "@/src/features/forms/mobile-input";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";

import { CustomerBottomDrawer } from "@/src/shared/ui/customer-bottom-drawer";
import { PrimaryButton, SecondaryButton } from "@/src/shared/ui/nwc-ui";
import { bookingPhone } from "@/src/domain/auth/auth-flow";
import {
  recipientFields,
  type AddressBookItem,
} from "@/src/domain/address-book";

type DirectoryEntryModalProps = {
  visible: boolean;
  item: AddressBookItem | null;
  itemLabel: string;
  itemDetail: string;
  onDismiss: () => void;
  problem: string;
  saving: boolean;
  onSave: (item: Omit<AddressBookItem, "id"> & { id?: string }) => void;
};

export function DirectoryEntryModal({
  visible,
  item,
  itemLabel,
  itemDetail,
  onDismiss,
  onSave,
  saving,
  problem,
}: DirectoryEntryModalProps) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const [label, setLabel] = useState("");
  const [detail, setDetail] = useState("");
  const [phone, setPhone] = useState("");
  const validPhone = Boolean(bookingPhone(phone));
  useEffect(() => {
    if (visible) {
      setLabel(item?.label ?? "");
      const fields = recipientFields(item ?? { detail: "" });
      setDetail(fields.address);
      setPhone(fields.phone);
    }
  }, [item, visible]);
  const save = () => {
    if (!label.trim() || !detail.trim() || !validPhone) return;
    onSave({
      id: item?.id || undefined,
      label: label.trim(),
      phone: phone.trim(),
      address: detail.trim(),
      detail: phone.trim() + " \u00b7 " + detail.trim(),
    });
  };
  return (
    <CustomerBottomDrawer
      visible={visible}
      overline="Recipient"
      title={item?.id ? "Edit recipient" : "Add recipient"}
      initialSnap="expanded"
      onDismiss={onDismiss}
      footer={
        <View style={{ gap: 8 }}>
          {problem && (
            <Text accessibilityRole="alert" style={{ color: nwcColors.error }}>
              {problem}
            </Text>
          )}
          <View style={styles.actions}>
            <SecondaryButton
              label="Cancel"
              onPress={onDismiss}
              style={styles.action}
            />
            <PrimaryButton
              label="Save recipient"
              icon="check"
              loading={saving}
              disabled={
                saving || !label.trim() || !detail.trim() || !validPhone
              }
              onPress={save}
              style={styles.action}
            />
          </View>
        </View>
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ flex: 1, color: nwcColors.foreground }}>
          Select from phone contacts
        </Text>
        <ContactPickerAction
          label="recipient"
          onContact={(contact) => {
            setLabel(contact.name);
            setPhone(contact.phone);
          }}
        />
      </View>
      <MobileInput
        label={itemLabel}
        value={label}
        onChangeText={setLabel}
        returnKeyType="next"
      />
      <MobileInput
        label="Phone number"
        keyboardType="phone-pad"
        action={false}
        blurError={
          phone.trim() && !validPhone
            ? "Enter 10 digits or include the country code."
            : undefined
        }
        value={phone}
        onChangeText={setPhone}
        returnKeyType="next"
      />

      <MobileInput
        label={itemDetail}
        value={detail}
        onChangeText={setDetail}
        returnKeyType="done"
      />
    </CustomerBottomDrawer>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    input: {
      minHeight: 50,
      paddingHorizontal: 13,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceElevated,
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    actions: { flexDirection: "row", gap: 9 },
    action: { minHeight: 44, flex: 1 },
  });
