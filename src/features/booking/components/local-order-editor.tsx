import { ConnectionNotice } from "@/src/shared/ui/connection-notice";
import { useEffect, useState } from "react";
import {
  Animated,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { sectionHeadingFont, Text } from "@/src/shared/ui/typography";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { bookingIssues } from "@/src/domain/booking/booking-validation";
import { blankCargoItem } from "@/src/domain/booking/booking-cargo";
import type { LocalDeliveryDraft } from "@/src/domain/cargo";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { IconButton, PrimaryButton } from "@/src/shared/ui/nwc-ui";
import { useLocalRouteSheet } from "../hooks/use-local-route-sheet";
import { CargoItemsForm } from "./cargo-items-form";
import { LocalContactFields } from "./local-contact-fields";
import { issueField, type OrderField } from "../local-order";

export function LocalOrderEditor({
  field,
  draft,
  onSave,
  onClose,
}: {
  field: OrderField;
  draft: LocalDeliveryDraft;
  onSave: (patch: Partial<LocalDeliveryDraft>) => void;
  onClose: () => void;
}) {
  const colors = useNwcColors();
  const [patch, setPatch] = useState<Partial<LocalDeliveryDraft>>({});
  const updateLocalDraft = (next: Partial<LocalDeliveryDraft>) =>
    setPatch((prev) => ({ ...prev, ...next }));
  const localDraft = { ...draft, ...patch };
  const items = localDraft.cargoItems?.length
    ? localDraft.cargoItems
    : [blankCargoItem()];
  const issue = bookingIssues("local", localDraft).find(
    (i) => issueField(i) === field,
  );
  const [attempted, setAttempted] = useState(false);
  const title = {
    cargo: "What are you sending?",
    sender: "Sender",
    receiver: "Recipient",
    instructions: "Delivery instructions",
  }[field];
  return (
    <DeliverySheet
      title={title}
      height={field === "instructions" ? 320 : field === "sender" ? 340 : 414}
      onClose={onClose}
      footer={
        <>
          {attempted && issue && (
            <Text accessibilityRole="alert" style={{ color: colors.error }}>
              {issue.message}
            </Text>
          )}
          <PrimaryButton
            label="Done"
            onPress={() => {
              if (issue) {
                setAttempted(true);
                return;
              }
              Keyboard.dismiss();
              onSave(patch);
            }}
          />
        </>
      }
    >
      {field === "cargo" ? (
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
      ) : (
        <LocalContactFields
          field={field}
          localDraft={localDraft}
          updateLocalDraft={updateLocalDraft}
        />
      )}
    </DeliverySheet>
  );
}

export function DeliverySheet({
  title,
  backdrop,
  expanded,
  allowTallCompact,
  height,
  children,
  footer,
  onClose,
}: {
  title: string;
  backdrop?: (inset: number) => React.ReactNode;
  expanded?: boolean;
  allowTallCompact?: boolean;
  height: number;
  children: React.ReactNode;
  footer: React.ReactNode;
  onClose: () => void;
}) {
  const colors = useNwcColors();
  const insets = useSafeAreaInsets();
  const close = () => {
    Keyboard.dismiss();
    onClose();
  };
  const { mapInset, sheetStyle, panHandlers, snap, setSnap, keyboardOpen } =
    useLocalRouteSheet(true, close, "compact", height, allowTallCompact);
  useEffect(() => {
    if (expanded !== undefined) setSnap(expanded ? "full" : "compact");
  }, [expanded, setSnap]);
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={{ flex: 1, backgroundColor: "rgba(0,20,32,0.36)" }}>
        {backdrop ? (
          backdrop(mapInset)
        ) : (
          <Pressable
            accessibilityLabel="Cancel edit"
            accessibilityRole="button"
            style={{ flex: 1 }}
            onPress={close}
          />
        )}
        <Animated.View
          accessibilityViewIsModal
          style={[
            {
              position: "absolute",
              left: 0,
              right: 0,
              backgroundColor: colors.background,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              overflow: "hidden",
            },
            sheetStyle,
          ]}
        >
          <View
            {...panHandlers}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              paddingTop: 4,
            }}
          >
            <View style={{ width: 44 }} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                snap === "full" ? "Collapse editor" : "Expand editor"
              }
              onPress={() => setSnap(snap === "full" ? "compact" : "full")}
              style={{
                height: 44,
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  backgroundColor: colors.tintC5D1D6,
                  height: 5,
                  width: 42,
                  borderRadius: 3,
                }}
              />
            </Pressable>
            <IconButton label="Cancel changes" icon="close" onPress={close} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{
              gap: 14,
              paddingHorizontal: 20,
              paddingBottom: 12,
            }}
          >
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: sectionHeadingFont,
                fontSize: 21,
                color: colors.foreground,
              }}
            >
              {title}
            </Text>
            {children}
          </ScrollView>
          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: 8,
              paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 16),
              gap: 6,
            }}
          >
            {footer}
          </View>
        </Animated.View>
      </View>
      <ConnectionNotice />
    </Modal>
  );
}
