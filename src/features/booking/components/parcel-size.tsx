import { RoundCheck } from "@/src/shared/ui/round-check";
import { Image, View, TouchableOpacity } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";

const sizes = [
  [2, "Papers", require("../../../../assets/images/services/parcel-0.png")],
  [5, "Shoebox", require("../../../../assets/images/services/parcel-1.png")],
  [15, "Carton", require("../../../../assets/images/services/parcel-2.png")],
  [25, "Suitcase", require("../../../../assets/images/services/parcel-3.png")],
] as const;

export function ParcelSize({
  weight,
  container,
  toggleContainer,
  choose,
}: {
  weight?: number;
  container?: boolean;
  toggleContainer: () => void;
  choose: (weight: number) => void;
}) {
  const c = useNwcColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: c.foreground, fontFamily: "Poppins_600SemiBold" }}>
        Weight per item
      </Text>
      <Text style={{ color: c.muted, fontSize: 13 }}>
        No scale? Tap a picture to estimate, then adjust the kg if needed.
      </Text>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {sizes.map(([kg, title, image]) => (
          <TouchableOpacity
            key={kg}
            accessibilityRole="radio"
            accessibilityState={{ checked: !container && weight === kg }}
            onPress={() => choose(kg)}
            style={{
              flex: 1,
              alignItems: "center",
              borderRadius: 16,
              paddingVertical: 6,
              borderWidth: 1.5,
              borderColor: !container && weight === kg ? "#E7AE05" : c.border,
              backgroundColor:
                !container && weight === kg ? "#FFCA2820" : undefined,
            }}
          >
            <Image
              source={image}
              style={{ width: "95%", height: 58 }}
              resizeMode="contain"
            />
            <Text style={{ color: c.foreground, fontSize: 11 }}>{title}</Text>
            <Text
              style={{
                color: c.foreground,
                fontFamily: "Poppins_600SemiBold",
                fontSize: 13,
              }}
            >
              {kg} kg
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        accessibilityRole="checkbox"
        accessibilityState={{ checked: !!container }}
        onPress={toggleContainer}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 12,
          minHeight: 64,
          borderRadius: 16,
          borderWidth: 1.5,
          borderColor: container ? "#E7AE05" : c.border,
          backgroundColor: container ? "#FFCA2820" : undefined,
        }}
      >
        <Image
          source={require("../../../../assets/images/services/parcel-container.png")}
          style={{ width: 82, height: 54 }}
          resizeMode="contain"
        />
        <View style={{ flex: 1 }}>
          <Text
            style={{ color: c.foreground, fontFamily: "Poppins_600SemiBold" }}
          >
            Shipping container
          </Text>
          <Text style={{ color: c.muted, fontSize: 12 }}>
            Enter loaded weight below
          </Text>
        </View>
        <RoundCheck checked={!!container} size={20} />
      </TouchableOpacity>
    </View>
  );
}
