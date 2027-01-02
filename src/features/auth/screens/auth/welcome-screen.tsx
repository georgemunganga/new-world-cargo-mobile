import { NwcWordmark } from "@/src/shared/ui/nwc-wordmark";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { PrimaryButton, SecondaryButton } from "@/src/shared/ui/nwc-ui";

export default function WelcomeScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <NwcWordmark style={styles.logo} />
        </View>

        <View style={styles.message}>
          <Text style={styles.title}>Move your Katundu with confidence.</Text>
          <Text style={styles.detail}>
            International shipping, local deliveries and cargo tracking, all in
            one place.
          </Text>
        </View>

        <SecondaryButton
          label="Track a shipment"
          icon="barcode-scan"
          onPress={() => router.push("/tracking" as Href)}
        />
        <PrimaryButton
          label="Continue"
          accessibilityHint="Continue to app permissions"
          onPress={() => router.push("/auth/permissions" as Href)}
          style={styles.continueButton}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: nwcColors.background,
    },
    content: {
      gap: 14,
      flexGrow: 1,
      paddingHorizontal: 24,
      paddingTop: 32,
      paddingBottom: 28,
    },
    header: { alignItems: "center" },
    logo: { width: 140, height: 56, marginVertical: -2, tintColor: nwcColors.primary },
    message: {
      flex: 1,
      minHeight: 240,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
      paddingVertical: 40,
    },
    title: {
      color: nwcColors.foreground,
      textAlign: "center",
      fontSize: 32,
      lineHeight: 40,
      letterSpacing: -0.8,
      fontFamily: "Poppins_600SemiBold",
    },
    detail: {
      maxWidth: 310,
      color: nwcColors.muted,
      textAlign: "center",
      fontSize: 15,
      lineHeight: 25,
      fontFamily: "Poppins_500Medium",
    },
    continueButton: { minHeight: 52, width: "100%" },
  });
