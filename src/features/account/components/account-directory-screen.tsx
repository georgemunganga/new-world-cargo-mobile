import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import { useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router } from "expo-router";

import { DirectoryEntryModal } from "@/src/features/account/components/directory-entry-modal";
import { LocationFinderDrawer } from "@/src/features/account/components/location-finder-drawer";
import { CustomerConfirmationDialog } from "@/src/shared/ui/customer-confirmation-dialog";
import { AppIcon } from "@/src/shared/ui/app-icon";
import {
  Card,
  IconButton,
  PrimaryButton,
  Screen,
} from "@/src/shared/ui/nwc-ui";
import { getCustomerApprovalPresentation } from "@/src/features/account/customer-approval";
import type {
  AddressBookItem,
  AddressBookKind,
} from "@/src/domain/address-book";
import { getDirectoryEditorPresentation } from "@/src/features/account/account-directory-presentation";

import { useAddressBook } from "@/src/features/account/hooks/use-address-book";

type DirectoryScreenProps = {
  kind: AddressBookKind;
  title: string;
  detail: string;
  itemLabel: string;
  itemDetail: string;
  icon: "map-marker-outline" | "account-multiple-outline";
};

export function AccountDirectoryScreen({
  kind,
  title,
  detail,
  itemLabel,
  itemDetail,
  icon,
}: DirectoryScreenProps) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const {
    placesState,
    recipientsState,
    savedPlaces,
    recipients,
    saveDirectoryItem,
    removeDirectoryItem,
  } = useAddressBook();
  const { status, errorMessage, refresh } =
    kind === "places" ? placesState : recipientsState;
  const items = kind === "places" ? savedPlaces : recipients;
  const [editing, setEditing] = useState<AddressBookItem | null>(null);
  const [removing, setRemoving] = useState<AddressBookItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const presentation = getDirectoryEditorPresentation(kind);
  const beginEdit = (item?: AddressBookItem) => {
    setProblem("");
    setEditing(item ?? { id: "", label: "", detail: "" });
  };
  const save = async (item: Omit<AddressBookItem, "id"> & { id?: string }) => {
    if (busy) return;
    setBusy(true);
    setProblem("");
    try {
      await saveDirectoryItem(kind, item);
      setEditing(null);
    } catch {
      setProblem("Couldn't save your changes. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const removal = getCustomerApprovalPresentation(
    "remove-directory-item",
    removing?.label,
  );
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
          <Text style={styles.headerTitle}>{title}</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <PrimaryButton
            label={kind === "places" ? "Add place" : "Add recipient"}
            icon="plus"
            onPress={() => beginEdit()}
          />
          {problem && !editing && !removing && (
            <Text accessibilityRole="alert" style={{ color: nwcColors.error }}>
              {problem}
            </Text>
          )}
          {errorMessage ? (
            <PrimaryButton
              label="Retry loading saved details"
              onPress={refresh}
            />
          ) : null}
          {!items.length && status === "loading" ? (
            <ListSkeleton />
          ) : items.length ? (
            <View style={styles.list}>
              {items.map((item) => (
                <Card key={item.id} style={styles.item}>
                  <View style={styles.itemIcon}>
                    <AppIcon
                      name={icon}
                      size={21}
                      color={nwcColors.foreground}
                    />
                  </View>
                  <View style={styles.itemCopy}>
                    <Text style={styles.itemTitle}>{item.label}</Text>
                    <Text style={styles.itemDetail}>{item.detail}</Text>
                  </View>
                  <View style={styles.itemActions}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${item.label}`}
                      onPress={() => beginEdit(item)}
                      style={[styles.action, minimumTouchTarget]}
                    >
                      <Text style={styles.editText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${item.label}`}
                      onPress={() => {
                        setProblem("");
                        setRemoving(item);
                      }}
                      style={[styles.action, minimumTouchTarget]}
                    >
                      <Text style={styles.removeText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              ))}
            </View>
          ) : status === "error" ? (
            <Text accessibilityRole="alert" style={styles.detail}>
              {errorMessage}
            </Text>
          ) : (
            <Card style={styles.empty}>
              <View style={styles.emptyIcon}>
                <AppIcon name={icon} size={24} color={nwcColors.primaryInk} />
              </View>
              <Text style={styles.emptyTitle}>
                No {title.toLowerCase()} yet
              </Text>
              <Text style={styles.emptyDetail}>{detail}</Text>
            </Card>
          )}
        </ScrollView>
        {presentation === "location-drawer" ? (
          <LocationFinderDrawer
            visible={Boolean(editing)}
            item={editing}
            saving={busy}
            problem={problem}
            onDismiss={() => {
              if (!busy) setEditing(null);
            }}
            onSave={save}
          />
        ) : (
          <DirectoryEntryModal
            visible={Boolean(editing)}
            item={editing}
            itemLabel={itemLabel}
            itemDetail={itemDetail}
            saving={busy}
            problem={problem}
            onDismiss={() => {
              if (!busy) setEditing(null);
            }}
            onSave={save}
          />
        )}
        <CustomerConfirmationDialog
          visible={Boolean(removing)}
          {...removal}
          onDismiss={() => {
            if (!busy) setRemoving(null);
          }}
          onApprove={async () => {
            if (!removing || busy) return;
            setBusy(true);
            try {
              await removeDirectoryItem(kind, removing.id);
            } catch {
              setProblem("Could not remove this entry. Please try again.");
            } finally {
              setBusy(false);
              setRemoving(null);
            }
          }}
        />
      </View>
    </Screen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: {
      flex: 1,
      paddingTop: 16,
      paddingHorizontal: 20,
      backgroundColor: nwcColors.background,
    },
    header: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerTitle: {
      color: nwcColors.foreground,
      fontSize: 15,
      lineHeight: 20,
      fontFamily: "Poppins_600SemiBold",
    },
    headerSpacer: { width: 44, height: 44 },
    content: { paddingTop: 24, paddingBottom: 42, gap: 20 },
    titleBlock: { gap: 4 },
    title: {
      color: nwcColors.foreground,
      fontSize: 29,
      lineHeight: 37,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: -0.5,
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
    },
    list: { gap: 9 },
    item: {
      minHeight: 78,
      padding: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    itemIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: nwcColors.surfaceNavyTint,
    },
    itemCopy: { minWidth: 0, flex: 1, gap: 2 },
    itemTitle: {
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    itemDetail: {
      color: nwcColors.muted,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
    },
    itemActions: { alignItems: "flex-end", gap: 3 },
    action: { minHeight: 44, justifyContent: "center", paddingHorizontal: 2 },
    editText: {
      color: nwcColors.info,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    removeText: {
      color: nwcColors.error,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    empty: { alignItems: "center", gap: 6, paddingVertical: 26 },
    emptyIcon: {
      width: 52,
      height: 52,
      borderRadius: 18,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: nwcColors.primary,
    },
    emptyTitle: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: "Poppins_600SemiBold",
    },
    emptyDetail: {
      color: nwcColors.muted,
      maxWidth: 260,
      textAlign: "center",
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
  });
