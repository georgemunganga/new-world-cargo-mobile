import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { router, type Href } from "expo-router";

import {
  AuthScreen,
  OtpInput,
} from "@/src/features/auth/components/auth-shell";
import { useAppToast } from "@/src/shared/ui/app-toast";
import { isValidFrontendOtp } from "@/src/domain/auth/auth-flow";

import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

export default function VerifyScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const [code, setCode] = useState("");
  const [seconds, setSeconds] = useState(60);
  const {
    customer,
    pendingAuth,
    authChallenge,
    authError,
    completeVerification,
    clearPendingAuth,
    resendVerification,
  } = useCustomerAuth();
  const toast = useAppToast();
  const [busy, setBusy] = useState(false);
  const isValid = isValidFrontendOtp(code);

  useEffect(() => {
    if (authError) toast.error(authError);
  }, [authError, toast]);

  useEffect(() => {
    if (customer) {
      router.replace("/(tabs)" as Href);
      return;
    }
    if (
      !customer &&
      (pendingAuth?.mode !== "register" ||
        authChallenge?.purpose !== "register")
    ) {
      router.replace("/auth/phone" as Href);
    }
  }, [customer, pendingAuth, authChallenge]);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const verify = async () => {
    if (busy) return;
    if (!isValid) {
      toast.error("Enter the six-digit code from your message.");
      return;
    }
    const completedRegistration = pendingAuth?.mode === "register";
    setBusy(true);
    const verified = await completeVerification(code).finally(() =>
      setBusy(false),
    );
    if (verified) {
      if (completedRegistration)
        toast.success("Account verified. Welcome to Newworld Cargo.");
    }
  };

  const changeDestination = () => {
    clearPendingAuth();
    router.replace(
      pendingAuth?.mode === "register" ? "/auth/register" : "/auth/phone",
    );
  };

  const resend = async () => {
    if (busy || seconds > 0) return;
    setCode("");
    setBusy(true);
    const sent = await resendVerification().finally(() => setBusy(false));
    if (sent) {
      setSeconds(authChallenge?.resendAfterSeconds ?? 30);
      toast.success("Verification code sent.");
    }
  };

  const destination =
    authChallenge?.destination ?? pendingAuth?.destination ?? "your account";
  const channel =
    (authChallenge?.channel ?? pendingAuth?.channel) === "email"
      ? "email"
      : "mobile number";

  return (
    <AuthScreen
      showBack
      title="Check your messages"
      detail={`Enter the six-digit code sent to your ${channel} ${destination}.`}
      primaryLabel="Verify and continue"
      onPrimary={verify}
      primaryDisabled={busy || !isValid}
      secondaryLabel="Use a different phone or email"
      onSecondary={changeDestination}
    >
      <OtpInput value={code} onChange={setCode} />
      <View style={styles.resendRow}>
        <Text style={styles.resendText}>Didn’t receive a code?</Text>
        <TouchableOpacity
          accessibilityLabel={
            seconds > 0
              ? `Resend in 0:${String(seconds).padStart(2, "0")}`
              : "Resend code"
          }
          style={minimumTouchTarget}
          accessibilityRole="button"
          disabled={busy || seconds > 0}
          onPress={resend}
        >
          <Text
            style={[styles.resendAction, seconds > 0 && styles.resendDisabled]}
          >
            {seconds > 0
              ? `Resend in 0:${String(seconds).padStart(2, "0")}`
              : "Resend code"}
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.helpCard}>
        <Text style={styles.helpTitle}>Security check</Text>
        <Text style={styles.helpDetail}>
          This confirms the contact on your customer account before opening
          shipment and payment details.
        </Text>
      </View>
    </AuthScreen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    resendRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 5,
    },
    resendText: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
    resendAction: {
      minHeight: 44,
      color: nwcColors.info,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    resendDisabled: { color: nwcColors.muted },
    helpCard: {
      borderRadius: 16,
      padding: 13,
      backgroundColor: nwcColors.surfaceAccent,
      gap: 3,
    },
    helpTitle: {
      color: nwcColors.warning,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
    },
    helpDetail: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
  });
