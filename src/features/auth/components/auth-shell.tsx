import { NwcWordmark } from "@/src/shared/ui/nwc-wordmark";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { MobileInput } from "@/src/features/forms/mobile-input";
import {
  useRef,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  type TextInputProps,
} from "react-native";
import { Text, TextInput } from "@/src/shared/ui/typography";
import { router } from "expo-router";
import { AppIcon } from "@/src/shared/ui/app-icon";
import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
  Screen,
} from "@/src/shared/ui/nwc-ui";

type AuthScreenProps = PropsWithChildren<{
  title?: string;
  detail?: string;
  primaryLabel: string;
  onPrimary: () => void | Promise<unknown>;
  primaryDisabled?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void | Promise<unknown>;
  showBack?: boolean;
  afterActions?: ReactNode;
}>;

export function AuthScreen({
  children,
  title,
  detail,
  primaryLabel,
  onPrimary,
  primaryDisabled,
  secondaryLabel,
  onSecondary,
  showBack = false,
  afterActions,
}: AuthScreenProps) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.select({ ios: "padding", default: undefined })}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.identity}>
            {showBack ? (
              <View style={styles.back}>
                <IconButton
                  label="Go back"
                  icon="arrow-left"
                  onPress={() => router.back()}
                />
              </View>
            ) : null}
            <NwcWordmark style={styles.logo} />
          </View>
          {title || detail ? (
            <View style={styles.copy}>
              {title ? <Text style={styles.title}>{title}</Text> : null}
              {detail ? <Text style={styles.detail}>{detail}</Text> : null}
            </View>
          ) : null}
          <View style={styles.children}>{children}</View>
          <View style={styles.actions}>
            <PrimaryButton
              label={primaryLabel}
              onPress={onPrimary}
              disabled={primaryDisabled}
            />
            {secondaryLabel && onSecondary ? (
              <SecondaryButton label={secondaryLabel} onPress={onSecondary} />
            ) : null}
            {afterActions}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export function AuthTextInput({
  label,
  error,
  ...inputProps
}: TextInputProps & { label: string; error?: string; blurError?: string }) {
  return <MobileInput {...inputProps} label={label} error={error} />;
}

export function AuthPasswordInput({
  label = "Password",
  error,
  ...inputProps
}: TextInputProps & { label?: string; error?: string }) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const [visible, setVisible] = useState(false);
  return (
    <MobileInput
      autoCapitalize="none"
      autoCorrect={false}
      {...inputProps}
      label={label}
      error={error}
      secureTextEntry={!visible}
      action={
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
          onPress={() => setVisible((current) => !current)}
          style={[styles.passwordToggle, minimumTouchTarget]}
        >
          <AppIcon
            name={visible ? "eye-off-outline" : "eye-outline"}
            size={21}
            color={nwcColors.muted}
          />
        </TouchableOpacity>
      }
    />
  );
}

export function OtpInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const inputRef = useRef<TextInput>(null);
  const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? "");
  const activeIndex = Math.min(value.length, 5);

  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>Verification code</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Enter six-digit verification code"
        onPress={() => inputRef.current?.focus()}
        style={[styles.otpInput, minimumTouchTarget]}
      >
        <View style={styles.otpRow}>
          {digits.map((digit, index) => (
            <View
              key={index}
              style={[
                styles.otpBox,
                index === activeIndex && styles.otpBoxActive,
                Boolean(digit) && styles.otpBoxFilled,
              ]}
            >
              <Text style={styles.otpDigit}>{digit}</Text>
            </View>
          ))}
        </View>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={(next) => onChange(next.replace(/\D/g, "").slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          caretHidden
          style={styles.otpHiddenInput}
        />
      </Pressable>
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    content: {
      flexGrow: 1,
      paddingHorizontal: 24,
      paddingTop: 28,
      paddingBottom: 24,
      gap: 22,
    },
    identity: { alignItems: "center", justifyContent: "center" },
    back: { position: "absolute", left: 0 },
    logo: { width: 140, height: 56, marginVertical: -2, tintColor: nwcColors.primary },
    copy: { gap: 6, alignItems: "center" },
    title: {
      color: nwcColors.foreground,
      textAlign: "center",
      fontSize: 27,
      lineHeight: 35,
      fontFamily: "Poppins_600SemiBold",
      letterSpacing: -0.6,
    },
    detail: {
      color: nwcColors.muted,
      textAlign: "center",
      fontSize: 14,
      lineHeight: 23,
      fontFamily: "Poppins_500Medium",
    },
    children: { gap: 15 },
    actions: { gap: 10 },
    inputGroup: { gap: 7 },
    inputLabel: {
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_700Bold",
    },
    input: {
      minHeight: 56,
      borderWidth: 1,
      borderColor: nwcColors.border,
      borderRadius: 16,
      color: nwcColors.foreground,
      backgroundColor: nwcColors.surfaceElevated,
      fontSize: 17,
      lineHeight: 22,
      fontFamily: "Poppins_600SemiBold",
      paddingHorizontal: 16,
    },
    inputError: { borderColor: nwcColors.error, borderWidth: 2 },
    errorText: {
      color: nwcColors.error,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
      paddingHorizontal: 2,
    },
    passwordFrame: {
      minHeight: 56,
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: nwcColors.border,
      borderRadius: 16,
      backgroundColor: nwcColors.surfaceElevated,
    },
    passwordInput: {
      flex: 1,
      minHeight: 54,
      color: nwcColors.foreground,
      fontSize: 17,
      lineHeight: 22,
      fontFamily: "Poppins_600SemiBold",
      paddingLeft: 16,
    },
    passwordToggle: {
      width: 52,
      height: 54,
      alignItems: "center",
      justifyContent: "center",
    },
    otpInput: { position: "relative" },
    otpRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
    otpBox: {
      flex: 1,
      aspectRatio: 0.82,
      maxHeight: 64,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    otpBoxActive: { borderColor: nwcColors.brandNavy, borderWidth: 2 },
    otpBoxFilled: {
      backgroundColor: nwcColors.surfaceRaised,
      borderColor: nwcColors.primary,
    },
    otpDigit: {
      color: nwcColors.foreground,
      fontSize: 24,
      lineHeight: 30,
      fontFamily: "Poppins_600SemiBold",
    },
    otpHiddenInput: {
      ...StyleSheet.absoluteFillObject,
      opacity: 0.01,
      color: "transparent",
    },
  });
