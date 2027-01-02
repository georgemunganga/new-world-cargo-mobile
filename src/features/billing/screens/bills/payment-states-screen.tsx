import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";
import { AppIcon } from "@/src/shared/ui/app-icon";
import {
  Card,
  IconButton,
  Screen,
  SectionHeader,
  StatusBadge,
} from "@/src/shared/ui/nwc-ui";
import {
  mockPaymentPresentation,
  type MockPaymentState,
} from "@/src/infrastructure/demo/fixtures/mock-billing";

import { useCustomerBillingAccount } from "@/src/features/billing/state/customer-billing-account";

const states: MockPaymentState[] = [
  "ready",
  "pending",
  "confirmed",
  "failed",
  "cancelled",
  "delayed",
  "refunded",
];

export default function PaymentStatesScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { paymentState, setPaymentState } = useCustomerBillingAccount();
  const choose = (state: MockPaymentState) => {
    setPaymentState(state);
    router.replace("/bills/payment-status" as Href);
  };
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.header}>
          <View>
            <SectionHeader title="Payment states" />
          </View>
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => router.back()}
          />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.banner}>
            <AppIcon
              name="flask-outline"
              size={20}
              color={nwcColors.primaryInk}
            />
            <Text style={styles.bannerText}>
              Set a payment outcome to review the customer language and recovery
              path. No money or external provider is involved.
            </Text>
          </View>
          {states.map((state) => {
            const item = mockPaymentPresentation(state);
            return (
              <TouchableOpacity
                style={minimumTouchTarget}
                key={state}
                accessibilityRole="button"
                accessibilityLabel={`Preview ${item.eyebrow}`}
                onPress={() => choose(state)}
                activeOpacity={0.76}
              >
                <Card
                  style={[
                    styles.card,
                    paymentState === state && styles.selected,
                  ]}
                >
                  <View style={styles.cardCopy}>
                    <Text style={styles.cardTitle}>{item.eyebrow}</Text>
                    <Text style={styles.cardDetail}>{item.title}</Text>
                  </View>
                  {paymentState === state ? (
                    <StatusBadge label="Selected" tone="success" icon="check" />
                  ) : (
                    <AppIcon
                      name="chevron-right"
                      size={21}
                      color={nwcColors.muted}
                    />
                  )}
                </Card>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </Screen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: nwcColors.background,
      paddingTop: 16,
      paddingHorizontal: 20,
    },
    header: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 12,
    },
    eyebrow: {
      color: nwcColors.info,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: 0.7,
      textTransform: "uppercase",
      marginBottom: 2,
    },
    content: { gap: 20, paddingTop: 14, paddingBottom: 30 },
    banner: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 9,
      padding: 14,
      borderRadius: 16,
      backgroundColor: nwcColors.surfaceRaised,
      marginBottom: 3,
    },
    bannerText: {
      color: nwcColors.warning,
      flex: 1,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    card: {
      minHeight: 74,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    selected: {
      borderColor: nwcColors.success,
      backgroundColor: nwcColors.surfaceRaised,
    },
    cardCopy: { flex: 1, gap: 2 },
    cardTitle: {
      color: nwcColors.foreground,
      fontSize: 14,
      lineHeight: 19,
      fontFamily: "Poppins_600SemiBold",
    },
    cardDetail: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_500Medium",
    },
  });
