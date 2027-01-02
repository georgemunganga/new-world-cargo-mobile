import type { AddressBookItem } from "@/src/domain/address-book";
import { View, TouchableOpacity } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";

export function SavedStops({
  places,
  select,
}: {
  places: AddressBookItem[];
  select: (place: AddressBookItem) => void;
}) {
  const c = useNwcColors();
  const available = places.filter(
    (p) => !p.country || /^(zm|zambia|zmb)$/i.test(p.country.trim()),
  );
  if (!available.length) return null;
  return (
    <View>
      <Text
        style={{
          fontFamily: "Poppins_600SemiBold",
          color: c.foreground,
          paddingVertical: 6,
        }}
      >
        Saved places
      </Text>
      {available.map((p) => (
        <TouchableOpacity
          accessibilityRole="button"
          key={p.id}
          onPress={() => select(p)}
          style={{
            flexDirection: "row",
            gap: 12,
            minHeight: 56,
            paddingVertical: 8,
            alignItems: "center",
          }}
        >
          <AppIcon name="bookmark-outline" color={c.muted} size={21} />
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{ color: c.foreground, fontFamily: "Poppins_500Medium" }}
            >
              {p.label}
            </Text>
            {p.detail !== p.label && (
              <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
                {p.detail}
              </Text>
            )}
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}
