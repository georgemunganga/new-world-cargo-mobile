import { minimumTouchTarget } from "@/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ImageSourcePropType,
} from "react-native";
import { Image } from "expo-image";
import { AppIcon, type AppIconName } from "@/ui/app-icon";

export function HomeServiceTile({
  title,
  subtitle,
  capacity,
  icon,
  image,
  variant = "half",
  onPress,
}: {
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
  const serviceNumber =
    title === "International Imports"
      ? "01"
      : title === "City-to-City"
        ? "02"
        : title === "Local Delivery"
          ? "03"
          : "04";

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Choose ${title}`}
      accessibilityHint={subtitle}
      onPress={onPress}
      activeOpacity={0.76}
      style={[minimumTouchTarget, styles.tile, styles[variant]]}
    >
      {variant === "compact" ? (
        <>
          <View style={styles.compactTopRow}>
            <Text style={styles.compactNumber}>{serviceNumber}</Text>
            <View style={styles.compactDecor}>
              {image ? (
                <Image
                  accessibilityIgnoresInvertColors
                  source={image}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                  style={styles.compactThumbnail}
                />
              ) : (
                <AppIcon
                  name={icon}
                  size={19}
                  color={nwcColors.foreground}
                  style={styles.compactIcon}
                />
              )}
              <AppIcon
                name="arrow-top-right"
                size={15}
                color={nwcColors.info}
              />
            </View>
          </View>
          <View style={styles.compactCopy}>
            <Text style={styles.compactTitle}>{title}</Text>
            {subtitle ? (
              <Text style={styles.compactSubtitle}>{subtitle}</Text>
            ) : null}
            {capacity ? (
              <Text style={styles.compactSubtitle}>{capacity}</Text>
            ) : null}
          </View>
        </>
      ) : (
        <>
          <View style={[styles.serviceNumber, dark && styles.customNumber]}>
            <Text style={[styles.number, dark && styles.darkText]}>
              {serviceNumber}
            </Text>
          </View>
          <View style={styles.copy}>
            <Text
              style={[
                styles.title,
                dark && styles.darkText,
                dark && styles.customTitle,
              ]}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitle, dark && styles.darkSubtext]}>
                {subtitle}
              </Text>
            ) : null}
            {capacity ? (
              <Text style={[styles.capacity, dark && styles.darkSubtext]}>
                {capacity}
              </Text>
            ) : null}
          </View>
          {image ? (
            <Image
              accessibilityIgnoresInvertColors
              source={image}
              contentFit="contain"
              cachePolicy="memory-disk"
              style={styles.thumbnail}
            />
          ) : null}
          <AppIcon
            name="arrow-top-right"
            size={22}
            color={dark ? nwcColors.primary : nwcColors.foreground}
            style={dark ? styles.customIcon : undefined}
          />
        </>
      )}
    </TouchableOpacity>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    serviceNumber: {
      width: 30,
      alignSelf: "stretch",
      justifyContent: "center",
    },
    number: {
      fontSize: 13,
      lineHeight: 20,
      fontFamily: "Poppins_500Medium",
      color: nwcColors.muted,
    },
    thumbnail: { width: 54, height: 50 },
    tile: {
      paddingVertical: 14,
      borderBottomWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      position: "relative",
      overflow: "visible",
      borderRadius: 0,
      padding: 0,
      backgroundColor: nwcColors.background,
      borderWidth: 0,
      borderColor: nwcColors.border,
      justifyContent: "flex-start",
    },
    half: { width: "100%", minHeight: 80 },
    wide: {
      width: "60%",
      minHeight: 98,
      padding: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderBottomWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surface,
    },
    custom: {
      width: "36%",
      minHeight: 98,
      padding: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderBottomWidth: 1,
      borderColor: nwcColors.brandNavy,
      backgroundColor: nwcColors.brandNavy,
      flexDirection: "column",
      alignItems: "stretch",
      justifyContent: "space-between",
      gap: 4,
    },
    compact: {
      width: "48%",
      minHeight: 122,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderBottomWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surface,
      flexDirection: "column",
      alignItems: "stretch",
      justifyContent: "space-between",
      gap: 8,
    },
    compactDark: {
      paddingVertical: 14,
      width: "100%",
      minHeight: 80,
      borderRadius: 0,
      padding: 0,
      backgroundColor: nwcColors.background,
      borderColor: nwcColors.border,
    },
    compactTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 6,
    },
    compactNumber: {
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    compactDecor: { flexDirection: "row", alignItems: "center", gap: 6 },
    compactThumbnail: { width: 36, height: 34 },
    compactIcon: {
      width: 34,
      height: 34,
      textAlign: "center",
      textAlignVertical: "center",
      borderRadius: 10,
      overflow: "hidden",
      backgroundColor: nwcColors.surfaceRaised,
    },
    compactCopy: { minWidth: 0, gap: 2 },
    compactTitle: {
      flexShrink: 1,
      flexWrap: "wrap",
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: -0.2,
    },
    compactSubtitle: {
      flexShrink: 1,
      flexWrap: "wrap",
      color: nwcColors.muted,
      fontSize: 10,
      lineHeight: 15,
      fontFamily: "Poppins_500Medium",
    },
    copy: { flex: 1, minWidth: 0, gap: 3 },
    customNumber: { width: "100%" },
    customTitle: { fontSize: 13, lineHeight: 18 },
    title: {
      flexShrink: 1,
      flexWrap: "wrap",
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: -0.3,
    },
    subtitle: {
      flexShrink: 1,
      flexWrap: "wrap",
      color: nwcColors.muted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_500Medium",
    },
    capacity: {
      color: nwcColors.foreground,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    darkText: { color: nwcColors.white },
    darkSubtext: { color: nwcColors.surfaceRaised },
    customIcon: { alignSelf: "flex-end" },
  });
