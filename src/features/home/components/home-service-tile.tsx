import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import {
  StyleSheet,
  TouchableOpacity,
  View,
  type ImageSourcePropType,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { Image } from "expo-image";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";

export function HomeServiceTile({
  stacked,
  title,
  subtitle,
  capacity,
  image,
  variant = "half",
  onPress,
}: {
  stacked: boolean;
  title: string;
  subtitle?: string;
  capacity?: string;
  icon: AppIconName;
  image?: ImageSourcePropType;
  variant?: "half" | "wide" | "custom" | "compact" | "compactDark";
  onPress: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const dark = variant === "custom";
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Choose ${title}`}
      accessibilityHint={[subtitle, capacity].filter(Boolean).join(", ")}
      onPress={onPress}
      activeOpacity={0.76}
      style={[
        minimumTouchTarget,
        styles.tile,
        styles[variant],
        stacked && styles.stacked,
      ]}
    >
      <View style={styles.copy}>
        <Text
          style={[
            styles.title,
            variant.includes("compact") && styles.compactTitle,
            dark && styles.darkText,
          ]}
        >
          {title}
        </Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        {capacity && <Text style={styles.capacity}>{capacity}</Text>}
      </View>
      {image ? (
        <View
          pointerEvents="none"
          style={[
            styles.art,
            variant === "wide" && styles.vehicle,
            stacked && styles.stackedArt,
          ]}
        >
          <View style={styles.shadow} />
          <Image
            source={image}
            accessible={false}
            accessibilityIgnoresInvertColors
            contentFit="contain"
            contentPosition="bottom right"
            cachePolicy="memory-disk"
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : (
        <AppIcon
          name="arrow-top-right"
          size={dark ? 36 : 28}
          color={dark ? nwcColors.primary : nwcColors.foreground}
          style={styles.arrow}
        />
      )}
    </TouchableOpacity>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    tile: {
      overflow: "visible",
      borderWidth: 1,
      borderColor:
        nwcColors.surface === nwcColors.white ? "#E3E9EB" : nwcColors.border,
      borderRadius: 24,
      padding: 14,
      backgroundColor: nwcColors.homeCard,
      justifyContent: "space-between",
      gap: 4,
    },
    half: { flex: 1, minHeight: 145 },
    compact: { flex: 1, minHeight: 132, borderRadius: 23, padding: 14 },
    compactDark: {
      flex: 1,
      minHeight: 116,
      backgroundColor: nwcColors.surfaceRaised,
    },
    wide: { flex: 2, minHeight: 142 },
    custom: {
      flex: 1,
      minHeight: 142,
      backgroundColor: nwcColors.brandNavy,
      borderColor: nwcColors.brandNavy,
      padding: 12,
    },
    stacked: {
      flex: 0,
      minHeight: 100,
      flexDirection: "row",
      alignItems: "center",
    },
    copy: { flexShrink: 1, minWidth: 0, gap: 1 },
    title: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 21,
      fontFamily: "Poppins_800ExtraBold",
      letterSpacing: -0.25,
    },
    compactTitle: { fontSize: 14, lineHeight: 18 },
    darkText: { color: nwcColors.white, fontSize: 14, lineHeight: 19 },
    subtitle: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_500Medium",
    },
    capacity: {
      color: nwcColors.foreground,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
    art: {
      width: 112,
      height: 76,
      alignSelf: "flex-end",
      marginRight: -18,
      marginBottom: -18,
    },
    vehicle: {
      width: 142,
      height: 108,
      marginTop: -18,
      marginRight: -19,
      marginBottom: -20,
    },
    stackedArt: {
      width: 94,
      height: 72,
      marginTop: 0,
      marginBottom: -8,
      marginRight: -10,
      alignSelf: "center",
    },
    shadow: {
      position: "absolute",
      bottom: 1,
      right: "8%",
      width: "70%",
      height: "9%",
      borderRadius: 50,
      backgroundColor: nwcColors.brandNavy,
      opacity: 0.12,
    },
    arrow: { alignSelf: "flex-end" },
  });
