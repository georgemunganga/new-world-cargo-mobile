import { ProfileAvatar } from "@/src/features/account/components/profile-avatar";
import { NwcWordmark } from "@/src/shared/ui/nwc-wordmark";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useCustomerNotifications } from "@/src/features/notifications/hooks/use-customer-notifications";
import {
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { IconButton } from "@/src/shared/ui/nwc-ui";
import { AppIcon } from "@/src/shared/ui/app-icon";

export function CustomerHomeHeader({
  customerName,
  avatarUrl,
  onTracking,
  onNotifications,
  onAccount,
}: {
  customerName?: string;
  avatarUrl?: string;
  onTracking: () => void;
  onNotifications: () => void;
  onAccount: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { notifications } = useCustomerNotifications();
  const firstName = customerName?.trim().split(/\s+/)[0] || "there";
  const { width } = useWindowDimensions();
  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        {width >= 375 && (
          <View style={styles.mark}>
            <AppIcon
              name="arrow-top-right"
              size={19}
              color={nwcColors.primaryInk}
            />
          </View>
        )}
        <NwcWordmark style={styles.wordmark} />
      </View>
      <View style={styles.actions}>
        <IconButton
          label="Track a shipment"
          icon="package-variant-closed"
          onPress={onTracking}
        />
        <IconButton
          label="Open notifications"
          icon="bell-outline"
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
          {avatarUrl ? (
            <ProfileAvatar name={customerName} uri={avatarUrl} size={40} />
          ) : (
            <Text style={styles.avatarText}>
              {firstName.slice(0, 1).toUpperCase()}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    header: {
      minHeight: 66,
      borderRadius: 24,
      paddingHorizontal: 12,
      backgroundColor: nwcColors.brandNavy,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    brand: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
    },
    mark: {
      height: 39,
      width: 39,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    wordmark: {
      width: 116,
      height: 46.4,
      flexShrink: 1,
      tintColor: nwcColors.primary,
    },
    actions: { flexDirection: "row", alignItems: "center", gap: 6 },
    avatar: {
      borderRadius: buttonRadius,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceElevated,
      borderWidth: 2,
      borderColor: nwcColors.primary,
    },
    avatarText: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_800ExtraBold",
    },
  });
