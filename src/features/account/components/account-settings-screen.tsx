import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import {
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";
import { AccountRow } from "@/src/features/account/components/account-row";
import { useCustomerContentInsets } from "@/src/shared/ui/layout/customer-screen-layout";
import { Screen } from "@/src/shared/ui/nwc-ui";
import { ProfileAvatar } from "./profile-avatar";
import { useCustomerProfile } from "../hooks/use-customer-profile";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

const entries: {
  title: string;
  detail: string;
  icon: AppIconName;
  path: string;
}[] = [
  {
    title: "Saved places",
    detail: "Pickup and delivery addresses",
    icon: "map-marker-outline",
    path: "/account/saved-places",
  },
  {
    title: "Recipients",
    detail: "People you send cargo to",
    icon: "account-outline",
    path: "/account/recipients",
  },
  {
    title: "Payment methods",
    detail: "Your saved mobile money accounts",
    icon: "wallet-outline",
    path: "/account/payment-methods",
  },
  {
    title: "Receipts",
    detail: "View your payment receipts",
    icon: "receipt-text-outline",
    path: "/bills/receipts",
  },
  {
    title: "Notifications",
    detail: "Choose the updates you receive",
    icon: "bell-outline",
    path: "/notifications/preferences",
  },
  {
    title: "Permissions",
    detail: "Camera, location and contacts",
    icon: "shield-check-outline",
    path: "/permissions",
  },
  {
    title: "Legal & policies",
    detail: "Terms and privacy",
    icon: "file-document-outline",
    path: "/account/legal",
  },
  {
    title: "Delete account",
    detail: "Request deletion of your account and personal data",
    icon: "account-outline",
    path: "/account/delete",
  },
  {
    title: "About Newworld Cargo",
    detail: "Learn about your cargo partner",
    icon: "information-outline",
    path: "/account/about",
  },
  {
    title: "Support",
    detail: "Get help with your shipment",
    icon: "headset",
    path: "/support",
  },
];

export function AccountSettingsScreen({
  hasFloatingNavigation = false,
}: {
  hasFloatingNavigation?: boolean;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { customer, signOut } = useCustomerAuth();
  const { profile } = useCustomerProfile();
  const current = profile && profile.id === customer?.id ? profile : customer;
  const name =
    current?.name?.trim() || customer?.name?.trim() || "Your account";
  const insets = useCustomerContentInsets({ hasFloatingNavigation });
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, insets]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Edit profile, ${name}`}
          accessibilityHint="Change your photo and contact details"
          activeOpacity={0.72}
          onPress={() => router.push("/account/profile" as Href)}
          style={styles.profile}
        >
          <ProfileAvatar
            name={current?.name || customer?.name}
            uri={current?.avatarUrl}
            size={64}
          />
          <View style={styles.identity}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.edit}>Edit profile</Text>
          </View>
          <AppIcon name="chevron-right" size={22} color={nwcColors.muted} />
        </TouchableOpacity>
        <View style={styles.group}>
          {entries.map((entry) => (
            <View key={entry.path} style={styles.row}>
              <AccountRow
                {...entry}
                onPress={() => router.push(entry.path as Href)}
              />
            </View>
          ))}
        </View>
        <AccountRow
          title="Sign out"
          detail="Sign out of your account on this device"
          icon="logout"
          onPress={async () => {
            await signOut();
            router.replace("/auth/phone" as Href);
          }}
        />
      </ScrollView>
    </Screen>
  );
}
export default AccountSettingsScreen;
const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    content: { gap: 16 },
    profile: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingVertical: 12,
    },
    identity: { flex: 1, minWidth: 0, gap: 2 },
    name: {
      fontSize: 22,
      lineHeight: 29,
      fontFamily: "Poppins_700Bold",
      color: nwcColors.foreground,
    },
    edit: {
      fontSize: 14,
      lineHeight: 21,
      fontFamily: "Poppins_500Medium",
      color: nwcColors.info,
    },
    group: {
      backgroundColor: nwcColors.background,
      borderRadius: 0,
      paddingHorizontal: 0,
    },
    row: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: nwcColors.border,
    },
  });
