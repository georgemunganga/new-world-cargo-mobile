import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { router, type Href } from "expo-router";

import {
  AuthPasswordInput,
  AuthScreen,
  AuthTextInput,
} from "@/src/features/auth/components/auth-shell";
import { useAppToast } from "@/src/shared/ui/app-toast";
import { isValidAuthIdentifier } from "@/src/domain/auth/auth-flow";

import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

export default function SignInScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const { customer, authError, completeCredentialSignIn } = useCustomerAuth();
  const toast = useAppToast();
  const valid = isValidAuthIdentifier(identifier) && password.length > 0;

  useEffect(() => {
    if (authError) toast.error(authError);
  }, [authError, toast]);

  useEffect(() => {
    if (customer) router.replace("/(tabs)" as Href);
  }, [customer]);
  const signIn = async () => {
    if (busy || !valid) return;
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
    <View style={styles.footer}>
      <View style={styles.accountPrompt}>
        <Text style={styles.promptText}>Don’t have an account?</Text>
        <TouchableOpacity
          accessibilityLabel="Sign up"
          style={minimumTouchTarget}
          accessibilityRole="link"
          disabled={busy}
          onPress={() => router.push("/auth/register" as Href)}
        >
          <Text style={styles.linkText}>Sign up</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        accessibilityLabel="Forgot password?"
        style={minimumTouchTarget}
        accessibilityRole="link"
        disabled={busy}
        onPress={() => router.push("/auth/forgot-password" as Href)}
      >
        <Text style={styles.linkText}>Forgot password?</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <AuthScreen
      title="Sign in to your account"
      detail={
        process.env.EXPO_PUBLIC_NWC_DEVICE_TEST === "1"
          ? "Staging · Use your Customer test account only."
          : "Welcome back. Enter your details to continue managing your cargo."
      }
      primaryLabel={busy ? "Signing in…" : "Sign in"}
      onPrimary={signIn}
      primaryDisabled={!valid || busy}
      afterActions={
        <>
          <TouchableOpacity
            accessibilityLabel="Track shipment directly"
            accessibilityRole="link"
            style={[
              {
                alignSelf: "center",
                minHeight: 44,
                justifyContent: "center",
              },
              minimumTouchTarget,
            ]}
            disabled={busy}
            onPress={() => router.push("/tracking" as Href)}
          >
            <Text style={styles.linkText}>Track shipment directly</Text>
          </TouchableOpacity>
          {footer}
        </>
      }
    >
      <AuthTextInput
        label="Email or phone number"
        placeholder="name@example.com or +260971234567"
        value={identifier}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        keyboardType="default"
        autoFocus
        onChangeText={setIdentifier}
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
      <Text style={styles.promptText}>
        You stay signed in until you sign out or your session expires.
      </Text>
    </AuthScreen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    footer: { alignItems: "center", gap: 12, marginTop: 2 },
    accountPrompt: { flexDirection: "row", alignItems: "center", gap: 5 },
    promptText: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    linkText: {
      color: nwcColors.info,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
  });
