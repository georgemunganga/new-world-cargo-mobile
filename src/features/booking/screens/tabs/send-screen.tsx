import { useStartBooking } from "@/src/features/booking/hooks/use-start-booking";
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
import { ServiceCard } from "@/src/features/booking/components/cargo-cards";
import { useFloatingNavigationClearance } from "@/src/shared/ui/navigation/use-floating-navigation-clearance";
import { Screen } from "@/src/shared/ui/nwc-ui";

export default function SendScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const floatingNavigationClearance = useFloatingNavigationClearance();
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
          <View style={styles.headingRow}>
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: "Poppins_700Bold",
                fontSize: 24,
                color: nwcColors.foreground,
              }}
            >
              Send cargo
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => router.push("/bookings/drafts" as Href)}
              style={[minimumTouchTarget, styles.ordersAction]}
            >
              <Text style={styles.ordersText}>Current orders</Text>
            </TouchableOpacity>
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
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 6,
    },
    ordersAction: {
      backgroundColor: nwcColors.surfaceRaised,
      borderRadius: 26,
      paddingHorizontal: 15,
      justifyContent: "center",
    },
    ordersText: {
      fontFamily: "Poppins_600SemiBold",
      color: nwcColors.foreground,
      fontSize: 13,
    },
    services: { gap: 0 },
    footerTitle: {
      color: nwcColors.foreground,
      fontSize: 16,
      lineHeight: 23,
      fontFamily: "Poppins_600SemiBold",
    },
  });
