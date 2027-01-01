import { useState } from "react";
import {
  Image,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActionSheetIOS,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  MAX_CARGO_ITEMS,
  MAX_CARGO_QUANTITY,
  parseCargoQuantity,
} from "@/src/domain/booking/booking-validation";
import type {
  BookingCargoAttachment,
  BookingCargoItem,
} from "@/src/domain/cargo";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";

type Props = {
  items: BookingCargoItem[];
  description: string;
  photos: BookingCargoAttachment[];
  supportingDocument?: BookingCargoAttachment;
  updateItem: (id: string, patch: Partial<BookingCargoItem>) => void;
  removeItem: (id: string) => void;
  addItem: () => void;
  onChangeDescription: (value: string) => void;
  choosePhoto: (capture?: boolean) => Promise<void>;
  chooseDocument: () => Promise<void>;
  removePhoto: (id: string) => void;
  removeDocument: () => void;
  attachmentMessage: string;
};

export function ParcelFields({
  items,
  description,
  photos,
  supportingDocument,
  updateItem,
  removeItem,
  addItem,
  onChangeDescription,
  choosePhoto,
  chooseDocument,
  removePhoto,
  removeDocument,
  attachmentMessage,
}: Props) {
  const colors = useNwcColors();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const ink = { color: colors.foreground };
  const surface = { backgroundColor: colors.homeCard };
  const divider = {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  };
  const options = [
    {
      icon: "camera-outline",
      label: "Take photo",
      run: () => choosePhoto(true),
    },
    {
      icon: "image-outline",
      label: "Choose from gallery",
      run: () => choosePhoto(),
    },
    {
      icon: "file-document-outline",
      label: supportingDocument ? "Replace document" : "Attach document",
      run: chooseDocument,
    },
  ] as const;
  const attach = () => {
    Keyboard.dismiss();
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [...options.map((o) => o.label), "Cancel"],
          cancelButtonIndex: options.length,
        },
        (index) => options[index]?.run(),
      );
    } else setOpen(true);
  };
  const button = (
    name: AppIconName,
    label: string,
    press: () => void,
    disabled = false,
    filled = false,
  ) => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={press}
      style={[s.button, filled && surface]}
    >
      <AppIcon
        name={name}
        color={disabled ? colors.muted : colors.foreground}
        size={21}
      />
    </TouchableOpacity>
  );
  return (
    <View>
      {items.map((item, i) => {
        const title = item.name.trim() || "item " + (i + 1);
        return (
          <View key={item.id} style={divider}>
            <View style={s.row}>
              <AppIcon
                name="package-variant-closed"
                color={colors.muted}
                size={21}
              />
              <TextInput
                autoCorrect={Platform.OS === "android" ? false : undefined}
                accessibilityLabel={"Cargo name " + (i + 1)}
                style={[s.input, ink]}
                placeholder="Item, e.g. shoes"
                placeholderTextColor={colors.muted}
                value={item.name}
                maxLength={255}
                onChangeText={(name) => updateItem(item.id, { name })}
                returnKeyType="done"
              />
              {items.length > 1 &&
                button("close", "Remove item " + (i + 1), () =>
                  removeItem(item.id),
                )}
            </View>
            <View style={[s.row, { paddingBottom: 10 }]}>
              <Text style={[s.label, ink, { flex: 1 }]}>Quantity</Text>
              <View style={[s.counter, surface]}>
                {button(
                  "minus",
                  "Decrease quantity for " + title,
                  () => updateItem(item.id, { quantity: item.quantity - 1 }),
                  item.quantity <= 1,
                )}
                <TextInput
                  accessibilityLabel={"Quantity for " + title}
                  style={[s.count, ink]}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  selectTextOnFocus
                  maxLength={6}
                  value={item.quantity ? String(item.quantity) : ""}
                  onChangeText={(value) =>
                    updateItem(item.id, { quantity: parseCargoQuantity(value) })
                  }
                />
                {button(
                  "plus",
                  "Increase quantity for " + title,
                  () => updateItem(item.id, { quantity: item.quantity + 1 }),
                  item.quantity >= MAX_CARGO_QUANTITY,
                )}
              </View>
            </View>
            {!item.quantity && (
              <Text accessibilityRole="alert" style={{ color: colors.error }}>
                Enter a quantity from 1 to 100,000.
              </Text>
            )}
          </View>
        );
      })}
      <View style={[s.row, divider]}>
        <AppIcon name="format-align-left" size={21} color={colors.muted} />
        <TextInput
          autoCorrect={Platform.OS === "android" ? false : undefined}
          accessibilityLabel="Parcel notes"
          placeholder="Add a note (optional)"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={4000}
          scrollEnabled
          value={description}
          onChangeText={onChangeDescription}
          style={[s.input, ink, { maxHeight: 104 }]}
        />
        {button("paperclip", "Attach a photo or document", attach, false, true)}
      </View>
      {attachmentMessage ? (
        <Text accessibilityRole="alert" style={{ color: colors.error }}>
          {attachmentMessage}
        </Text>
      ) : null}
      {photos.length > 0 && (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 10, paddingVertical: 8 }}
        >
          {photos.map((photo, i) => (
            <View key={photo.id} style={[s.preview, surface]}>
              {photo.uri && /^(file|content):/i.test(photo.uri) ? (
                <Image
                  accessibilityLabel={"Parcel photo " + (i + 1)}
                  source={{ uri: photo.uri }}
                  style={s.preview}
                />
              ) : (
                <AppIcon name="image-outline" color={colors.muted} />
              )}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={"Remove photo " + (i + 1)}
                style={[
                  s.button,
                  {
                    position: "absolute",
                    right: 0,
                    top: 0,
                    alignItems: "flex-end",
                    justifyContent: "flex-start",
                    padding: 4,
                  },
                ]}
                onPress={() => removePhoto(photo.id)}
              >
                <AppIcon
                  name="close"
                  color="white"
                  size={18}
                  style={{
                    backgroundColor: "rgba(0,0,0,0.65)",
                    borderRadius: 14,
                    padding: 3,
                  }}
                />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
      {supportingDocument && (
        <View style={[s.row, divider]}>
          <AppIcon name="file-document-outline" color={colors.muted} />
          <Text numberOfLines={1} style={[ink, { flex: 1 }]}>
            {supportingDocument.name}
          </Text>
          {button("close", "Remove document", removeDocument)}
        </View>
      )}
      {items.length < MAX_CARGO_ITEMS && (
        <TouchableOpacity
          accessibilityRole="button"
          style={s.row}
          onPress={() => {
            Keyboard.dismiss();
            addItem();
          }}
        >
          <AppIcon name="plus" color={colors.foreground} size={21} />
          <Text style={[s.label, ink]}>Add another item</Text>
        </TouchableOpacity>
      )}
      <Modal
        transparent
        visible={open}
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,20,32,0.36)" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss attachments"
            style={{ flex: 1 }}
            onPress={() => setOpen(false)}
          />
          <View
            style={{
              backgroundColor: colors.background,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              paddingHorizontal: 22,
              paddingTop: 10,
              paddingBottom: Math.max(16, insets.bottom),
            }}
          >
            {options.map((option) => (
              <TouchableOpacity
                key={option.label}
                accessibilityRole="button"
                style={[s.row, divider]}
                onPress={() => {
                  setOpen(false);
                  void option.run();
                }}
              >
                <AppIcon name={option.icon} color={colors.foreground} />
                <Text style={[s.label, ink]}>{option.label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              accessibilityRole="button"
              style={[s.row, { justifyContent: "center" }]}
              onPress={() => setOpen(false)}
            >
              <Text style={[s.label, ink]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 },
  button: {
    minHeight: 44,
    minWidth: 44,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  counter: { flexDirection: "row", alignItems: "center", borderRadius: 26 },
  count: {
    minWidth: 54,
    minHeight: 44,
    padding: 0,
    textAlign: "center",
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  label: { fontSize: 15, fontFamily: "Poppins_500Medium", flexShrink: 1 },
  input: {
    fontFamily: "Poppins_400Regular",
    fontSize: 15,
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 0,
    paddingVertical: 12,
  },
  preview: {
    width: 84,
    height: 84,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
});
