import { useBookingDraft } from "../../state/booking-draft";
import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { useStartBooking } from "@/src/features/booking/hooks/use-start-booking";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, type Href } from "expo-router";
import { ServiceCard } from "@/src/features/booking/components/cargo-cards";
import { useFloatingNavigationClearance } from "@/src/shared/ui/navigation/use-floating-navigation-clearance";
import { Screen } from "@/src/shared/ui/nwc-ui";

export default function SendScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const floatingNavigationClearance = useFloatingNavigationClearance();
  const { savedDrafts, refreshSavedDrafts } = useBookingDraft();
  useFocusEffect(
    useCallback(() => {
      void refreshSavedDrafts();
    }, [refreshSavedDrafts]),
  );
  const startBooking = useStartBooking();
  const openLocalRoute = () => void startBooking("local");
  return (
    <Screen>
      <View style={styles.page}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: floatingNavigationClearance },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View>
            <Text
              style={{
                color: nwcColors.foreground,
                fontFamily: "Poppins_700Bold",
                fontSize: 26,
              }}
              accessibilityRole="header"
            >
              Send cargo
            </Text>
          </View>
          <View style={styles.services}>
            <ServiceCard
              service="local"
              image={require("@/assets/images/services/new-world-scooter.png")}
              onPress={openLocalRoute}
            />
            <ServiceCard
              service="intercity"
              image={require("@/assets/images/services/new-world-truck.png")}
              onPress={() => void startBooking("intercity")}
            />
            <ServiceCard
              service="import"
              image={require("@/assets/images/services/cargo-parcel-transparent.png")}
              onPress={() => void startBooking("import")}
            />
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void startBooking("custom")}
            style={[minimumTouchTarget, { justifyContent: "center" }]}
          >
            <Text style={styles.footerTitle}>Custom request</Text>
          </TouchableOpacity>
          {savedDrafts.length > 0 && (
            <View style={styles.headingRow}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Open saved booking drafts"
                onPress={() => router.push("/bookings/drafts" as Href)}
                style={[styles.draftsAction, minimumTouchTarget]}
              >
                <Text style={styles.draftsText}>Saved drafts</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </Screen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: nwcColors.background },
    content: { paddingHorizontal: 24, paddingTop: 22, gap: 28 },
    headingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
    },
    draftsAction: {
      alignSelf: "flex-end",
      minHeight: 44,
      justifyContent: "center",
      paddingHorizontal: 4,
    },
    draftsText: {
      color: nwcColors.info,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_600SemiBold",
    },
    services: { gap: 0 },
    footerTitle: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 23,
      fontFamily: "Poppins_600SemiBold",
    },
  });
