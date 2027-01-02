import { SecondaryButton } from "@/src/shared/ui/nwc-ui";
import { AppIcon } from "@/src/shared/ui/app-icon";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";

import {
  AuthPasswordInput,
  AuthScreen,
  AuthTextInput,
} from "@/src/features/auth/components/auth-shell";
import { useAppToast } from "@/src/shared/ui/app-toast";
import { useAuthIdentifier } from "@/src/features/auth/hooks/use-auth-identifier";

import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

export default function SignInScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { identifier, validate, input } = useAuthIdentifier("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const { customer, authError, completeCredentialSignIn } = useCustomerAuth();
  const toast = useAppToast();

  useEffect(() => {
    if (authError) toast.error(authError);
  }, [authError, toast]);

  useEffect(() => {
    if (customer) router.replace("/(tabs)" as Href);
  }, [customer]);
  const signIn = async () => {
    if (busy || !validate() || !password) return;
    setBusy(true);
    try {
      const signedIn = await completeCredentialSignIn(
        identifier.trim(),
        password,
      );
      if (signedIn) {
        setPassword("");
      }
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <View style={styles.accountPrompt}>
      <Text style={styles.promptText}>Don’t have an account?</Text>
      <TouchableOpacity
        accessibilityLabel="Sign up"
        style={[minimumTouchTarget, { justifyContent: "center" }]}
        accessibilityRole="link"
        disabled={busy}
        onPress={() => router.push("/auth/register" as Href)}
      >
        <Text style={styles.linkText}>Sign up</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <AuthScreen
      title="Sign in to your account"
      detail="Welcome back. Enter your details to continue managing your cargo."
      primaryLabel={busy ? "Signing in…" : "Sign in"}
      onPrimary={signIn}
      primaryDisabled={!identifier.trim() || !password || busy}
      afterActions={
        <>
          {footer}
          <TouchableOpacity
            accessibilityLabel="Forgot password?"
            style={[minimumTouchTarget, styles.footerLink]}
            accessibilityRole="link"
            disabled={busy}
            onPress={() => router.push("/auth/forgot-password" as Href)}
          >
            <Text style={styles.linkText}>Forgot password?</Text>
          </TouchableOpacity>
          {process.env.EXPO_PUBLIC_APP_ENV !== "production" && (
            <>
              <View style={styles.divider}>
                <View style={styles.line} />
                <Text style={styles.promptText}>OR</Text>
                <View style={styles.line} />
              </View>
              <View style={styles.googleOption}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Sign in with Google"
                  accessibilityState={{ disabled: true }}
                  disabled
                  style={styles.googleButton}
                >
                  <AppIcon name="google" size={21} color={nwcColors.muted} />
                  <Text style={styles.googleText}>Sign in with Google</Text>
                </TouchableOpacity>
                <Text style={styles.googleHint}>Unavailable in this build</Text>
              </View>
            </>
          )}
          <SecondaryButton
            label="Track a shipment"
            icon="barcode-scan"
            disabled={busy}
            onPress={() => router.push("/tracking" as Href)}
          />
        </>
      }
    >
      <AuthTextInput
        label="Email or phone number"
        placeholder="Email or mobile number"
        {...input}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        keyboardType="default"
      />
      <AuthPasswordInput
        value={password}
        placeholder="Enter your password"
        autoComplete="current-password"
        textContentType="password"
        onChangeText={setPassword}
        onSubmitEditing={signIn}
        returnKeyType="go"
      />
    </AuthScreen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    googleOption: { gap: 5 },
    googleButton: {
      minHeight: 56,
      borderRadius: buttonRadius,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceRaised,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      paddingHorizontal: 18,
      paddingVertical: 14,
    },
    googleText: {
      flexShrink: 1,
      textAlign: "center",
      fontFamily: "Poppins_700Bold",
      fontSize: 15,
      lineHeight: 20,
      color: nwcColors.muted,
    },
    googleHint: {
      textAlign: "center",
      fontFamily: "Poppins_500Medium",
      fontSize: 12,
      lineHeight: 18,
      color: nwcColors.muted,
    },
    footerLink: { alignSelf: "center", justifyContent: "center" },
    divider: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginVertical: 4,
    },
    line: {
      flex: 1,
      height: StyleSheet.hairlineWidth,
      backgroundColor: nwcColors.border,
    },
    accountPrompt: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      flexWrap: "wrap",
      gap: 5,
    },
    promptText: {
      color: nwcColors.muted,
      fontSize: 14,
      lineHeight: 21,
      fontFamily: "Poppins_600SemiBold",
    },
    linkText: {
      color: nwcColors.info,
      fontSize: 14,
      lineHeight: 21,
      fontFamily: "Poppins_600SemiBold",
    },
  });
