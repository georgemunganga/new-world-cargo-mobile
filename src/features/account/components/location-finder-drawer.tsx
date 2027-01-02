import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { LocalLocationPicker } from "@/src/features/navigation/maps/local-location-picker";
import { useAppToast } from "@/src/shared/ui/app-toast";
import {
  useMobileInputStyles,
  MobileInput,
} from "@/src/features/forms/mobile-input";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, TouchableOpacity, Keyboard } from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";

import { CustomerMap } from "@/src/features/navigation/maps/customer-map";
import { CustomerBottomDrawer } from "@/src/shared/ui/customer-bottom-drawer";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { PrimaryButton, SecondaryButton } from "@/src/shared/ui/nwc-ui";
import type { AddressBookItem } from "@/src/domain/address-book";
import {
  loadRouteReferenceData,
  resolveRouteSuggestion,
  routeSuggestionToAddress,
  searchLiveRouteSuggestions,
  searchRouteSuggestions,
  type RouteSuggestion,
} from "@/src/infrastructure/maps/route-autocomplete";

type LocationFinderDrawerProps = {
  visible: boolean;
  item: AddressBookItem | null;
  onDismiss: () => void;
  problem: string;
  saving: boolean;
  onSave: (item: Omit<AddressBookItem, "id"> & { id?: string }) => void;
};

export function LocationFinderDrawer({
  visible,
  item,
  onDismiss,
  onSave,
  saving,
  problem,
}: LocationFinderDrawerProps) {
  const mobileInputStyles = useMobileInputStyles();

  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const selection = useRef(0);
  const [resolving, setResolving] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const toast = useAppToast();
  const [label, setLabel] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<RouteSuggestion | null>(null);
  const [suggestions, setSuggestions] = useState<RouteSuggestion[]>([]);
  useEffect(() => {
    selection.current++;
    setResolving(false);
    setMapOpen(false);
    if (visible) {
      setLabel(item?.label ?? "");
      setQuery(item?.detail ?? "");
      setSelected(
        item?.city
          ? {
              id: item.id,
              label: item.label,
              detail: item.detail,
              city: item.city,
              area: item.area || item.city,
              country: item.country,
              latitude: item.latitude,
              longitude: item.longitude,
              kind: "address",
            }
          : null,
      );
    }
  }, [item, visible]);
  const [referenceVersion, setReferenceVersion] = useState(0);
  useEffect(() => {
    if (!visible) return;
    let mounted = true;
    void loadRouteReferenceData().then(() => {
      if (mounted) setReferenceVersion((value) => value + 1);
    });
    return () => {
      mounted = false;
    };
  }, [visible]);
  useEffect(() => {
    let mounted = true;
    if (!visible || selected)
      return () => {
        mounted = false;
      };
    setSuggestions(searchRouteSuggestions("intercity", query));
    if (query.trim().length < 3)
      return () => {
        mounted = false;
      };
    const timer = setTimeout(() => {
      void searchLiveRouteSuggestions("intercity", query)
        .then((records) => {
          if (mounted) setSuggestions(records);
        })
        .catch(() => undefined);
    }, 300);
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [query, referenceVersion, visible, selected]);
  const selectedAddress = selected
    ? routeSuggestionToAddress(selected)
    : undefined;
  const save = () => {
    if (!label.trim() || !query.trim()) return;
    onSave({
      id: item?.id || undefined,
      label: label.trim(),
      detail: selected?.detail || query.trim(),
      city: selected?.city,
      area: selected?.area,
      country: selected?.country,
      latitude: selected?.latitude,
      longitude: selected?.longitude,
    });
  };
  return (
    <>
      <CustomerBottomDrawer
        visible={visible}
        overline="Saved place"
        title={item?.id ? "Edit saved place" : "Find a place"}
        initialSnap="expanded"
        onDismiss={onDismiss}
        footer={
          <View style={{ gap: 8 }}>
            {problem && (
              <Text
                accessibilityRole="alert"
                style={{ color: nwcColors.error }}
              >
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
                label="Save place"
                icon="check"
                loading={saving}
                disabled={
                  saving ||
                  resolving ||
                  !label.trim() ||
                  !query.trim() ||
                  !selected
                }
                onPress={save}
                style={styles.action}
              />
            </View>
          </View>
        }
      >
        <MobileInput
          label="Name, e.g. Home or Work"
          value={label}
          onChangeText={setLabel}
          returnKeyType="next"
        />
        {selected ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={"Change address, " + query}
            onPress={() => {
              setQuery("");
              setSelected(null);
            }}
            style={styles.result}
          >
            <AppIcon
              name="map-marker-outline"
              size={20}
              color={nwcColors.foreground}
            />
            <Text style={[styles.resultName, { flex: 1 }]}>{query}</Text>
            <Text style={[styles.resultName, { color: nwcColors.info }]}>
              Change
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={[styles.search, mobileInputStyles.frame]}>
            <AppIcon name="magnify" size={19} color={nwcColors.info} />
            <TextInput
              accessibilityLabel="Search for an address"
              value={query}
              onChangeText={(value) => {
                selection.current++;
                setResolving(false);
                setQuery(value);
                setSelected(null);
              }}
              placeholder="Search for an address"
              placeholderTextColor={nwcColors.tint91A0AE}
              returnKeyType="search"
              style={[styles.searchInput, mobileInputStyles.text]}
            />
          </View>
        )}
        <SecondaryButton
          label={selected ? "Adjust on map" : "Choose on map"}
          icon="map-marker-outline"
          onPress={() => {
            Keyboard.dismiss();
            selection.current++;
            setResolving(false);
            setMapOpen(true);
          }}
        />
        {selectedAddress && (
          <CustomerMap
            mode="route-preview"
            purpose="snapshot"
            destination={selectedAddress}
            height={180}
            style={styles.map}
          />
        )}
        {resolving && (
          <Text accessibilityLiveRegion="polite">Checking address...</Text>
        )}
        {!selected && (
          <View style={styles.results}>
            {suggestions.map((suggestion) => (
              <TouchableOpacity
                key={suggestion.id}
                style={styles.result}
                accessibilityRole="button"
                disabled={saving || resolving}
                onPress={async () => {
                  Keyboard.dismiss();
                  const request = ++selection.current;
                  setResolving(true);
                  try {
                    const resolved = await resolveRouteSuggestion(suggestion);
                    if (request !== selection.current) return;
                    if (
                      resolved.countryCode !== "ZM" &&
                      resolved.country !== "Zambia"
                    ) {
                      toast.error("Choose a place in Zambia.");
                      return;
                    }
                    setSelected(resolved);
                    setQuery(resolved.detail || resolved.label);
                  } catch {
                    if (request === selection.current)
                      toast.error(
                        "Could not confirm this place. Please try again.",
                      );
                  } finally {
                    if (request === selection.current) setResolving(false);
                  }
                }}
              >
                <View style={styles.resultIcon}>
                  <AppIcon
                    name={
                      suggestion.kind === "branch"
                        ? "warehouse"
                        : "map-marker-outline"
                    }
                    size={18}
                    color={nwcColors.foreground}
                  />
                </View>
                <View style={styles.resultCopy}>
                  <Text style={styles.resultName}>{suggestion.label}</Text>
                  {!!suggestion.detail &&
                    suggestion.detail !== suggestion.label && (
                      <Text style={styles.resultDetail}>
                        {suggestion.detail}
                      </Text>
                    )}
                </View>
                <AppIcon
                  name="chevron-right"
                  size={20}
                  color={nwcColors.muted}
                />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </CustomerBottomDrawer>
      {mapOpen ? (
        <LocalLocationPicker
          addressBook
          startAtCurrentLocation={!selectedAddress}
          city={{
            city: selected?.city || "Lusaka",
            latitude: selected?.latitude ?? -15.3875,
            longitude: selected?.longitude ?? 28.3228,
          }}
          restrictToCity={false}
          target="destination"
          initial={selectedAddress}
          onClose={() => setMapOpen(false)}
          onConfirm={(address) => {
            setSelected({
              id: "map-selection",
              label: address.detail,
              detail: address.detail,
              city: address.city,
              area: address.area,
              latitude: address.latitude,
              longitude: address.longitude,
              country: "Zambia",
              countryCode: "ZM",
              kind: "address",
            });
            setQuery(address.detail);
            setMapOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    map: { borderRadius: 20 },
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
    search: {
      minHeight: 50,
      paddingHorizontal: 13,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceElevated,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    searchInput: {
      flex: 1,
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    results: { gap: 7 },
    result: {
      minHeight: 64,
      paddingVertical: 10,
      borderRadius: 15,
      paddingLeft: 9,
      paddingRight: 7,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: nwcColors.surface,
    },
    resultIcon: {
      width: 35,
      height: 35,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceNavyTint,
    },
    resultCopy: { flex: 1 },
    resultName: {
      fontFamily: "Poppins_600SemiBold",
      fontSize: 15,
      color: nwcColors.foreground,
    },
    resultDetail: {
      fontFamily: "Poppins_500Medium",
      fontSize: 13,
      color: nwcColors.muted,
    },
    actions: { flexDirection: "row", gap: 9 },
    action: { minHeight: 44, flex: 1 },
  });
