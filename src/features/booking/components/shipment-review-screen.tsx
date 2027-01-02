import { useNwcColors } from "@/src/shared/ui/use-nwc-colors";
import type { ComponentProps } from "react";
import { ScrollView, View, } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen, IconButton, PrimaryButton } from "@/src/shared/ui/nwc-ui";

import type { BookingScreen } from "@/src/features/booking/components/booking-ui";
export function ShipmentReviewScreen({
  title,
  detail,
  children,
  continueLabel,
  continueDisabled,
  submitting = false,
  onContinue,
}: ComponentProps<typeof BookingScreen> & {submitting?:boolean}) {
  const nwcColors = useNwcColors();

  const insets = useSafeAreaInsets();
  return (
    <Screen>
      <View style={{ flex: 1 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: 10,
            gap: 12,
          }}
        >
          <IconButton
            label="Go back"
            icon="arrow-left"
            onPress={() => { if (!submitting) router.back(); }}
          />
          <Text
            style={{
              flex: 1,
              fontSize: 22,
              color: nwcColors.foreground,
              fontFamily: "Poppins_700Bold",
            }}
          >
            {title}
          </Text>
        </View>
        <ScrollView
          pointerEvents={submitting ? "none" : "auto"}
          accessibilityElementsHidden={submitting}
          importantForAccessibility={submitting ? "no-hide-descendants" : "auto"}
          contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 28 }}
          keyboardShouldPersistTaps="handled"
        >
          <Text
            style={{ color: nwcColors.muted, fontSize: 13, lineHeight: 19 }}
          >
            {detail}
          </Text>
          {children}
        </ScrollView>
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 16),
            borderTopWidth: 1,
            borderColor: nwcColors.border,
          }}
        >
          <PrimaryButton
            label={continueLabel}
            loading={submitting}
            disabled={submitting || continueDisabled}
            onPress={onContinue}
            icon="arrow-right"
          />
        </View>
      </View>
    </Screen>
  );
}
