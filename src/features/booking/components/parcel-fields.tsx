import { parcelPresets } from "@/src/domain/booking/parcel-presets";
import { ParcelSize } from "./parcel-size";
import { ConnectionNotice } from "@/src/shared/ui/connection-notice";
import { useState } from "react";
import {
  Image,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  ActionSheetIOS,
  Platform,
} from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  cargoVolume,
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
  intercity?: boolean;
  measurements?: boolean;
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
  measurements,
  intercity,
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
            {measurements && (
              <Measurements
                intercity={intercity}
                item={item}
                update={updateItem}
              />
            )}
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
        <ConnectionNotice />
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

const measures = [
  ["weight", "Weight (kg)"],
  ["lengthCm", "Length (cm)"],
  ["widthCm", "Width (cm)"],
  ["heightCm", "Height (cm)"],
] as const;
function Measurements({
  intercity,
  item,
  update,
}: {
  intercity?: boolean;
  item: BookingCargoItem;
  update: Props["updateItem"];
}) {
  const colors = useNwcColors();
  const [expanded, toggle] = useState(() =>
    measures.slice(intercity ? 1 : 0).some(([key]) => item[key] != null),
  );
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [editingWeight, setEditingWeight] = useState(
    () =>
      !!item.weight &&
      (!item.parcelSize ||
        !parcelPresets[item.parcelSize]?.choices.some(
          ([, kg]) => kg === item.weight,
        )),
  );
  const volume = cargoVolume([item]);
  const summary = [
    item.weight && item.quantity
      ? (item.weight * item.quantity).toFixed(3).replace(/\.?0+$/, "") + " kg"
      : null,
    volume ? Number(volume.toFixed(6)) + " m\u00b3" : null,
  ]
    .filter(Boolean)
    .join("  \u00b7  ");
  const fields = (weightOnly: boolean) => (
    <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
      {measures
        .filter(([key]) => !intercity || (key === "weight") === weightOnly)
        .map(([key, label]) => (
          <View
            key={key}
            style={{ width: weightOnly ? "100%" : "47%", gap: 4 }}
          >
            <Text style={{ fontSize: 13, color: colors.muted }}>
              {weightOnly ? "Packed weight (kg)" : label}
            </Text>
            <TextInput
              accessibilityLabel={label + " for " + (item.name || "parcel")}
              keyboardType="decimal-pad"
              maxLength={10}
              style={{
                borderRadius: 22,
                minHeight: 46,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: 14,
                color: colors.foreground,
              }}
              value={inputs[key] ?? String(item[key] ?? "")}
              onChangeText={(raw) => {
                const text = raw.replace(",", ".");
                setInputs((old) => ({ ...old, [key]: text }));
                const value = Number(text);
                update(item.id, {
                  [key]: !text
                    ? undefined
                    : /^\d*\.?\d{0,3}$/.test(text) && value > 0
                      ? value
                      : -1,
                });
              }}
            />
          </View>
        ))}
    </View>
  );
  return (
    <View style={{ paddingBottom: 6 }}>
      {intercity && (
        <>
          <ParcelSize
            item={item}
            editing={editingWeight}
            edit={() => setEditingWeight(true)}
            choose={(parcelSize, weight) => {
              setEditingWeight(false);
              setInputs((old) => ({
                ...old,
                weight: weight == null ? "" : String(weight),
              }));
              update(item.id, {
                parcelSize,
                weight,
                container: parcelSize === "container",
              });
            }}
          />
          {editingWeight && fields(true)}
        </>
      )}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => toggle(!expanded)}
        style={{
          minHeight: 46,
          flexDirection: "row",
          gap: 8,
          alignItems: "center",
        }}
      >
        <Text
          style={{
            flex: 1,
            color: colors.foreground,
            fontFamily: "Poppins_500Medium",
          }}
        >
          {intercity
            ? summary
              ? summary + " total  \u00b7  Dimensions"
              : "Dimensions (optional)"
            : summary || "Weight and size (optional)"}
        </Text>
        <AppIcon
          name={expanded ? "chevron-up" : "chevron-down"}
          color={colors.muted}
        />
      </TouchableOpacity>
      {expanded && (
        <View style={{ gap: 8, paddingBottom: 10 }}>
          <Text style={{ color: colors.muted }}>
            Per item, including packaging
          </Text>
          {fields(false)}
        </View>
      )}
    </View>
  );
}
