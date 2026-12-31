import { minimumTouchTarget } from "@/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { useCustomerNotifications } from "@/lib/use-cases/use-customer-notifications";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AppIcon } from "@/ui/app-icon";

export function CustomerHomeHeader({
  customerName,
  onTracking,
  onNotifications,
  onAccount,
}: {
  customerName?: string;
  onTracking: () => void;
  onNotifications: () => void;
  onAccount: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { notifications } = useCustomerNotifications();
  const firstName = customerName?.trim().split(/\s+/)[0] || "there";
  return (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <View style={styles.brand}>
          <Image
            accessibilityLabel="Newworld Cargo"
            source={require("@/assets/images/new-world-cargo-logo.png")}
            resizeMode="contain"
            style={styles.wordmark}
          />
        </View>
        <View style={styles.actions}>
          <HeaderNotification
            badge={notifications.some((item) => item.unread)}
            onPress={onNotifications}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open Account"
            accessibilityHint="Open your account and delivery preferences"
            onPress={onAccount}
            activeOpacity={0.74}
            style={[styles.avatar, minimumTouchTarget]}
          >
            <Text style={styles.avatarText}>
              {firstName.slice(0, 1).toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.greeting}>
        <Text style={styles.eyebrow}>YOUR CARGO DESK</Text>
        <Text accessibilityRole="header" style={styles.title}>
          Hello, {firstName}.
        </Text>
        <Text style={styles.subtitle}>Let’s get it moving.</Text>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Track a shipment"
        onPress={onTracking}
        activeOpacity={0.76}
        style={[styles.trackAction, minimumTouchTarget]}
      >
        <AppIcon name="barcode-scan" size={18} color={nwcColors.info} />
        <Text style={styles.trackLabel}>Track a shipment</Text>
        <AppIcon name="arrow-top-right" size={16} color={nwcColors.info} />
      </TouchableOpacity>
    </View>
  );
}

function HeaderNotification({
  badge,
  onPress,
}: {
  badge: boolean;
  onPress: () => void;
}) {
  const colors = useNwcColors();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={
        badge
          ? "Open notifications, unread notifications"
          : "Open notifications"
      }
      accessibilityHint={badge ? "You have unread notifications." : undefined}
      onPress={onPress}
      style={[
        { alignItems: "center", justifyContent: "center" },
        minimumTouchTarget,
      ]}
    >
      <AppIcon name="bell-outline" size={22} color={colors.foreground} />
      {badge ? (
        <View
          style={{
            position: "absolute",
            right: 9,
            top: 8,
            height: 8,
            width: 8,
            borderRadius: 4,
            backgroundColor: colors.primary,
            borderWidth: 1.5,
            borderColor: colors.background,
          }}
        />
      ) : null}
    </TouchableOpacity>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    header: {
      gap: 12,
      paddingTop: 2,
      backgroundColor: nwcColors.background,
    },
    topRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    brand: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
    },
    wordmark: { width: 132, height: 44 },
    actions: { flexDirection: "row", alignItems: "center", gap: 4 },
    greeting: { gap: 1 },
    eyebrow: {
      color: nwcColors.info,
      fontSize: 9,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: 1.2,
    },
    title: {
      flexShrink: 1,
      flexWrap: "wrap",
      fontSize: 26,
      lineHeight: 34,
      letterSpacing: -0.6,
      fontFamily: "Poppins_600SemiBold",
      color: nwcColors.foreground,
    },
    subtitle: {
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "Poppins_500Medium",
      color: nwcColors.muted,
    },
    trackAction: {
      alignSelf: "flex-start",
      minHeight: 44,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surface,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      borderRadius: 10,
    },
    trackLabel: {
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
      color: nwcColors.foreground,
    },
    avatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceAccent,
      borderWidth: 1,
      borderColor: nwcColors.border,
    },
    avatarText: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
  });
