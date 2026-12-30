import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { router, type Href } from "expo-router";

import {
  AuthPasswordInput,
  AuthScreen,
  AuthTextInput,
  OtpInput,
} from "@/src/features/auth/components/auth-shell";
import { AppNotice } from "@/src/shared/ui/nwc-ui";
import { useAppToast } from "@/src/shared/ui/app-toast";
import { mobileEnv } from "@/src/infrastructure/config/env";
import { useAuthIdentifier } from "@/src/features/auth/hooks/use-auth-identifier";

import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

const DEFAULT_RESEND_SECONDS = 60;

export default function ForgotPasswordScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const { customer } = useCustomerAuth();
  const { identifier, validate, input } = useAuthIdentifier(
    customer?.email ?? "",
  );
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [changed, setChanged] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const { authChallenge, authError, requestPasswordReset, resetPassword } =
    useCustomerAuth();
  const toast = useAppToast();

  useEffect(() => {
    if (!sent || seconds <= 0) return;
    const timer = setTimeout(
      () => setSeconds((current) => Math.max(0, current - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [seconds, sent]);

  useEffect(() => {
    if (authError) toast.error(authError);
  }, [authError, toast]);

  const requestReset = async () => {
    if (busy || !validate()) return;
    setBusy(true);
    const started = await requestPasswordReset(identifier).finally(() =>
      setBusy(false),
    );
    if (started) {
      setConfirm("");
      setCode("");
      setPassword("");
      setSent(true);
      setSeconds(authChallenge?.resendAfterSeconds ?? DEFAULT_RESEND_SECONDS);
      toast.success(
        mobileEnv.appEnvironment === "production"
          ? "If eligible, check your email for a code."
          : "For approved accounts, check the staging test inbox.",
      );
    }
  };
  const submitNewPassword = async () => {
    if (busy) return;
    if (confirm !== password) return toast.error("Passwords do not match.");
    setBusy(true);
    const saved = await resetPassword(code.trim(), password).finally(() =>
      setBusy(false),
    );
    if (saved) {
      toast.success("Password changed. Sign in with your new password.");
      setCode("");
      setPassword("");
      setConfirm("");
      setChanged(true);
    }
  };
  const resend = async () => {
    if (seconds > 0) return;
    await requestReset();
  };
  const resendDelay = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const resendLabel =
    seconds > 0 ? `Resend code in ${resendDelay}` : "Resend code";
  if (changed)
    return (
      <AuthScreen
        showBack
        primaryLabel="Back to sign in"
        onPrimary={() => router.replace("/auth/phone" as Href)}
      >
        <AppNotice
          tone="success"
          message="Password changed. Sign in with your new password."
        />
      </AuthScreen>
    );
  return (
    <AuthScreen
      showBack
      title={sent ? "Enter your six-digit code" : "Reset your password"}
      detail={
        sent
          ? "Your code expires in 10 minutes."
          : "Enter your email or 10-digit phone number. We’ll send the code by email."
      }
      primaryLabel={sent ? "Save new password" : "Send verification code"}
      onPrimary={sent ? submitNewPassword : requestReset}
      primaryDisabled={
        busy ||
        (sent
          ? !/^\d{6}$/.test(code.trim()) || password.length < 8 || !confirm
          : false)
      }
      secondaryLabel={customer ? "Back to account" : "Back to sign in"}
      onSecondary={() =>
        customer ? router.back() : router.replace("/auth/phone" as Href)
      }
    >
      {!sent ? (
        <AuthTextInput
          label="Email or phone number"
          placeholder="name@example.com or 0971234567"
          {...input}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="default"
          autoComplete="username"
          autoFocus
        />
      ) : null}
      {sent ? (
        <>
          <OtpInput value={code} onChange={setCode} />
          <AuthPasswordInput
            label="New password"
            placeholder="At least 8 characters"
            value={password}
            autoComplete="new-password"
            textContentType="newPassword"
            onChangeText={setPassword}
          />
          <AuthPasswordInput
            label="Confirm new password"
            placeholder="Repeat your new password"
            value={confirm}
            autoComplete="new-password"
            textContentType="newPassword"
            onChangeText={setConfirm}
          />
          <TouchableOpacity
            accessibilityLabel={resendLabel}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy || seconds > 0 }}
            disabled={busy || seconds > 0}
            onPress={resend}
            style={[styles.resendButton, minimumTouchTarget]}
          >
            <Text style={[styles.resend, seconds > 0 && styles.resendDisabled]}>
              {resendLabel}
            </Text>
          </TouchableOpacity>
        </>
      ) : null}
    </AuthScreen>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    resendButton: { minHeight: 44, alignItems: "center", paddingVertical: 8 },
    resend: {
      color: nwcColors.info,
      textAlign: "center",
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    resendDisabled: { color: nwcColors.muted },
  });
