import { useState } from "react";
import { View, TouchableOpacity, Keyboard } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import { SecondaryButton } from "@/src/shared/ui/nwc-ui";
import { useAddressBook } from "@/src/features/account/hooks/use-address-book";
import { savedPlaceToAddress } from "@/src/domain/booking/account-directory-booking";
import { routeSuggestionToAddress } from "@/src/infrastructure/maps/route-autocomplete";
import { LocalLocationPicker } from "@/src/features/navigation/maps/local-location-picker";
import type { Address } from "@/src/domain/cargo";
import { localStopLabel } from "../local-stop-label";
import { ManualStop } from "../screens/custom/custom-editor";
import { SavedStops } from "./saved-stops";
import { DeliverySheet } from "./local-order-editor";
import { RouteEntryCard } from "./route-entry-card";

export function StopPicker({
  initial,
  previous,
  choose,
  close,
}: {
  initial?: Address;
  previous?: Address;
  choose: (a: Address) => void;
  close: () => void;
}) {
  const [mode, setMode] = useState<"search" | "map" | "gps" | "manual">(
    "search",
  );
  const { savedPlaces } = useAddressBook();
  const back = () => setMode("search");
  if (mode === "manual")
    return (
      <ManualStop
        pickup={false}
        initial={initial}
        choose={choose}
        close={back}
      />
    );
  const pin = mode === "gps" ? undefined : (initial ?? previous);
  if (mode !== "search")
    return (
      <LocalLocationPicker
        restrictToCity={false}
        city={{
          city: pin?.city || "Lusaka",
          latitude: pin?.latitude ?? -15.3875,
          longitude: pin?.longitude ?? 28.3228,
        }}
        initial={
          pin?.latitude != null && pin.longitude != null ? pin : undefined
        }
        startAtCurrentLocation={!pin}
        target="destination"
        otherStop={previous}
        onConfirm={choose}
        onClose={back}
      />
    );
  return (
    <DeliverySheet
      title={initial ? "Edit stop" : "Add stop"}
      height={720}
      onClose={close}
      footer={
        <SecondaryButton
          label="Enter address manually"
          onPress={() => {
            Keyboard.dismiss();
            setMode("manual");
          }}
        />
      }
    >
      <RouteEntryCard
        scope="custom"
        singleStop
        editingTarget="to"
        from={{ value: "", detail: "" }}
        to={{ value: initial?.detail ?? "", detail: initial?.area ?? "" }}
        savedPlaces={
          <SavedStops
            places={savedPlaces}
            select={(place) => choose(savedPlaceToAddress(place))}
          />
        }
        onSuggestionSelect={(_, item) => choose(routeSuggestionToAddress(item))}
        onManualEntryPress={(_, gps) => setMode(gps ? "gps" : "map")}
      />
    </DeliverySheet>
  );
}

export function RequestStops({
  points,
  edit,
  change,
}: {
  points: Address[];
  edit: (index: number) => void;
  change: (points: Address[]) => void;
}) {
  const c = useNwcColors();
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 22,
        paddingHorizontal: 12,
      }}
    >
      {points.map((point, i) => (
        <View
          key={i}
          style={{
            flexDirection: "row",
            alignItems: "center",
            minHeight: 60,
            borderTopWidth: i ? 1 : 0,
            borderColor: c.border,
          }}
        >
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => edit(i)}
            style={{
              flex: 1,
              paddingVertical: 10,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
            }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: c.border,
              }}
            >
              {i ? (
                <Text
                  style={{
                    color: c.foreground,
                    fontFamily: "Poppins_600SemiBold",
                  }}
                >
                  {i}
                </Text>
              ) : (
                <AppIcon
                  name="package-variant-closed"
                  size={18}
                  color={c.foreground}
                />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, color: c.muted }}>
                {i === 0
                  ? "Pickup"
                  : i === points.length - 1
                    ? "Final delivery"
                    : "Stop " + i}
              </Text>
              <Text
                numberOfLines={2}
                style={{
                  color: c.foreground,
                  fontFamily: "Poppins_600SemiBold",
                  fontSize: 14,
                }}
              >
                {localStopLabel(point) || point.city}
              </Text>
            </View>
          </TouchableOpacity>
          {i > 1 && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={"Move stop " + i + " up"}
              style={{ padding: 12 }}
              onPress={() => {
                const next = [...points];
                [next[i - 1], next[i]] = [next[i], next[i - 1]];
                change(next);
              }}
            >
              <AppIcon name="arrow-up" size={20} color={c.foreground} />
            </TouchableOpacity>
          )}
          {i > 0 && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={"Remove stop " + i}
              style={{ padding: 12 }}
              onPress={() => change(points.filter((_, index) => i !== index))}
            >
              <AppIcon name="close-circle" size={20} color={c.error} />
            </TouchableOpacity>
          )}
        </View>
      ))}
    </View>
  );
}
