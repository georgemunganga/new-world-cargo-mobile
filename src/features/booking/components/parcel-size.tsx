import { RoundCheck } from "@/src/shared/ui/round-check";
import { Image, View, TouchableOpacity } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import type { BookingCargoItem } from "@/src/domain/cargo";
import {
  parcelPresets,
  type ParcelKind,
} from "@/src/domain/booking/parcel-presets";

const sizes = [
  [
    "small",
    "Small parcel",
    require("../../../../assets/images/services/parcel-1.png"),
  ],
  [
    "suitcase",
    "Suitcase",
    require("../../../../assets/images/services/parcel-3.png"),
  ],
  [
    "container",
    "Shipping container",
    require("../../../../assets/images/services/parcel-container.png"),
  ],
] as const;

export function ParcelSize({
  item,
  choose,
  editing,
  edit,
}: {
  item: BookingCargoItem;
  choose: (kind: ParcelKind, kg?: number) => void;
  editing: boolean;
  edit: () => void;
}) {
  const c = useNwcColors();
  const selected = item.container ? "container" : item.parcelSize;

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: c.foreground, fontFamily: "Poppins_600SemiBold" }}>
        What size is it?
      </Text>
      <View
        accessibilityRole="radiogroup"
        style={{ flexDirection: "row", gap: 7 }}
      >
        {sizes.map(([kind, title, image]) => {
          const active = selected === kind;
          return (
            <TouchableOpacity
              key={kind}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => {
                if (!active) choose(kind, parcelPresets[kind].initial);
              }}
              style={{
                flex: 1,
                alignItems: "center",
                borderRadius: 17,
                paddingVertical: 8,
                borderWidth: 1.5,
                borderColor: active ? "#E7AE05" : c.border,
                backgroundColor: active ? "#FFCA2820" : undefined,
              }}
            >
              <View style={{ alignSelf: "flex-end", marginRight: 7 }}>
                <RoundCheck checked={active} size={17} />
              </View>
              <Image
                source={image}
                style={{ width: "91%", height: 56 }}
                resizeMode="contain"
              />
              <Text
                style={{
                  color: c.foreground,
                  fontFamily: "Poppins_500Medium",
                  fontSize: 12,
                  textAlign: "center",
                  paddingHorizontal: 3,
                }}
              >
                {title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {selected && (
        <>
          <Text style={{ color: c.muted, fontSize: 13 }}>
            {selected === "container"
              ? "Estimate the loaded weight per container"
              : "Choose the closest estimate per item"}
          </Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {parcelPresets[selected].choices.map(([label, kg]) => {
              const on = !editing && item.weight === kg;
              return (
                <TouchableOpacity
                  key={kg}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => choose(selected, kg)}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    borderRadius: 22,
                    borderWidth: 1,
                    borderColor: on ? "#E7AE05" : c.border,
                    backgroundColor: on ? "#FFCA2820" : undefined,
                    justifyContent: "center",
                    paddingHorizontal: 5,
                  }}
                >
                  <Text
                    style={{
                      textAlign: "center",
                      color: c.foreground,
                      fontSize: 12,
                      fontFamily: "Poppins_500Medium",
                    }}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}
      {!editing && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={edit}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Text
            style={{
              color: c.foreground,
              fontFamily: "Poppins_500Medium",
              fontSize: 13,
            }}
          >
            Enter weight in kg
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
