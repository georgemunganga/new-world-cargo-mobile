import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { ListSkeleton } from "@/src/shared/ui/skeleton";
import { useMobileInputStyles } from "@/src/features/forms/mobile-input";
import { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";

import { AppIcon } from "@/src/shared/ui/app-icon";
import { PrimaryButton, SecondaryButton } from "@/src/shared/ui/nwc-ui";

import { usePublicTracking } from "@/src/features/tracking/hooks/use-public-tracking";

type TrackingLookupContentProps = {
  onDismiss?: () => void;
  mode: "overlay" | "screen";
};

function TrackingLookupContent({
  onDismiss,
  mode,
}: TrackingLookupContentProps) {
  const mobileInputStyles = useMobileInputStyles();

  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const params = useLocalSearchParams<{ code?: string }>();
  const initialCode = typeof params.code === "string" ? params.code : "";
  const [code, setCode] = useState(initialCode);
  const { customer } = useCustomerAuth();
  const [state, setState] = useState<
    "idle" | "loading" | "not-found" | "unavailable"
  >("idle");
  const tracking = usePublicTracking();
  const demoCode = "EXP-LUN06501";
  const track = tracking.track;
  useEffect(() => {
    if (!initialCode) return;
    let active = true;
    setCode(initialCode);
    setState("loading");
    void track(initialCode).then((result) => {
      if (active && result?.kind === "found") {
        onDismiss?.();
        router.replace({
          pathname: "/tracking/result",
          params: { code: initialCode },
        } as unknown as Href);
      }
      if (active)
        setState(
          result?.kind === "found"
            ? "idle"
            : result?.kind === "not-found"
              ? "not-found"
              : "unavailable",
        );
    });
    return () => {
      active = false;
    };
  }, [initialCode, track, onDismiss]);
  const openResult = (code: string) => {
    onDismiss?.();
    router.push({
      pathname: "/tracking/result",
      params: { code },
    } as unknown as Href);
  };
  const search = async () => {
    if (!code.trim() || state === "loading") return;
    setState("loading");
    const result = await tracking.track(code);
    if (result?.kind === "found") {
      setState("idle");
      openResult(code);
      return;
    }
    setState(
      !result || result.kind === "unavailable" ? "unavailable" : "not-found",
    );
  };
  const useDemo = () => {
    setCode(demoCode);
    setState("idle");
  };
  const resultMessage =
    tracking.result && tracking.result.kind !== "found"
      ? tracking.result.message
      : undefined;
  const alert =
    state === "unavailable"
      ? (resultMessage ??
        "Tracking is temporarily unavailable. Please try again.")
      : state === "not-found"
        ? (resultMessage ??
          (code.trim()
            ? "Shipment not found. Check the code and try again."
            : "Enter a tracking number to continue."))
        : undefined;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.panel,
        mode === "screen" && styles.panelScreen,
      ]}
    >
      <View style={styles.headingRow}>
        <TouchableOpacity
          accessibilityLabel={customer ? "Home" : "Sign in"}
          style={minimumTouchTarget}
          accessibilityRole="link"
          onPress={() => {
            onDismiss?.();
            router.push(
              customer ? ("/(tabs)" as Href) : ("/auth/phone" as Href),
            );
          }}
        >
          <Text style={styles.demoText}>{customer ? "Home" : "Sign in"}</Text>
        </TouchableOpacity>
        <View style={styles.brandIcon}>
          <AppIcon
            name="package-variant-closed"
            size={22}
            color={nwcColors.primaryInk}
          />
        </View>
        {onDismiss ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Close tracking search"
            onPress={onDismiss}
            style={[styles.close, minimumTouchTarget]}
          >
            <AppIcon name="close" size={20} color={nwcColors.muted} />
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>Track a shipment</Text>
        <Text style={styles.detail}>
          Enter your cargo tracking number to see its latest move.
        </Text>
      </View>
      <View style={styles.form}>
        <View
          style={[
            styles.inputFrame,
            (state === "not-found" || state === "unavailable") &&
              styles.inputError,
          ]}
        >
          <AppIcon name="barcode-scan" size={20} color={nwcColors.info} />
          <TextInput
            autoFocus
            editable={state !== "loading"}
            accessibilityLabel="Tracking number"
            accessibilityHint={
              alert ?? "Enter a tracking number, then activate Track shipment."
            }
            value={code}
            onChangeText={(value) => {
              setCode(value);
              setState("idle");
            }}
            autoCapitalize="characters"
            placeholder="Tracking number"
            placeholderTextColor={nwcColors.tint91A0AE}
            returnKeyType="go"
            onSubmitEditing={search}
            style={[styles.input, mobileInputStyles.text]}
          />
        </View>
        {alert ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {alert}
          </Text>
        ) : null}
        <PrimaryButton
          label={
            state === "loading"
              ? "Looking up shipment"
              : state === "unavailable"
                ? "Try again"
                : "Track shipment"
          }
          icon="arrow-right"
          disabled={state === "loading"}
          onPress={search}
        />
      </View>
      <View style={styles.secondaryActions}>
        <SecondaryButton
          label="Enter code manually"
          icon="barcode-scan"
          onPress={() => {
            onDismiss?.();
            router.push("/tracking/scan" as Href);
          }}
        />
        {__DEV__ ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Use test tracking code"
            onPress={useDemo}
            style={[styles.demo, minimumTouchTarget]}
          >
            <Text style={styles.demoText}>Use test code: {demoCode}</Text>
            <AppIcon name="chevron-right" size={17} color={nwcColors.info} />
          </TouchableOpacity>
        ) : null}
      </View>
      {state === "loading" ? <ListSkeleton kind="shipment" count={1} /> : null}
      {tracking.errorMessage ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {tracking.errorMessage}
        </Text>
      ) : null}
      <Text style={styles.support}>Track any shipment without signing in.</Text>
    </ScrollView>
  );
}

export function TrackingLookupOverlay({
  visible,
  onDismiss,
}: {
  visible: boolean;
  onDismiss: () => void;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={styles.modal}>
        <Pressable
          accessibilityLabel="Close shipment tracking"
          accessibilityRole="button"
          style={[styles.dim, minimumTouchTarget]}
          onPress={onDismiss}
        />
        <View style={styles.overlayPanel}>
          <TrackingLookupContent mode="overlay" onDismiss={onDismiss} />
        </View>
      </View>
    </Modal>
  );
}

export function PublicTrackingLookupScreen() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <View style={styles.screen}>
      <TrackingLookupContent mode="screen" />
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    modal: {
      flex: 1,
      justifyContent: "center",
      paddingHorizontal: 20,
      backgroundColor: "rgba(1,38,66,0.26)",
    },
    dim: { ...StyleSheet.absoluteFillObject },
    overlayPanel: {
      backgroundColor: nwcColors.surface,
      borderRadius: 12,
      overflow: "hidden",
      maxWidth: 480,
      alignSelf: "center",
      width: "100%",
    },
    screen: {
      flex: 1,
      paddingVertical: 16,
      paddingHorizontal: 20,
      backgroundColor: nwcColors.background,
    },
    panel: {
      borderRadius: 0,
      padding: 24,
      gap: 26,
      backgroundColor: nwcColors.surface,
      borderWidth: 0,
      borderColor: nwcColors.border,
      shadowColor: nwcColors.brandNavy,
      shadowOpacity: 0,
      shadowRadius: 30,
      shadowOffset: { width: 0, height: 14 },
      elevation: 2,
    },
    panelScreen: {
      borderRadius: 0,
      borderTopWidth: 4,
      borderTopColor: nwcColors.primary,
      paddingTop: 24,
      width: "100%",
      maxWidth: 480,
      alignSelf: "center",
      backgroundColor: nwcColors.background,
      borderColor: nwcColors.border,
      shadowOpacity: 0.06,
    },
    headingRow: {
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: nwcColors.border,
      minHeight: 43,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    brandIcon: {
      width: 43,
      height: 43,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    close: {
      width: 44,
      minHeight: 44,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.surfaceRaised,
    },
    copy: { paddingVertical: 16, gap: 16 },
    overline: {
      color: nwcColors.info,
      fontSize: 10,
      lineHeight: 14,
      letterSpacing: 0.7,
      textTransform: "uppercase",
      fontFamily: "Poppins_600SemiBold",
    },
    title: {
      color: nwcColors.foreground,
      fontSize: 42,
      lineHeight: 49,
      letterSpacing: -1.6,
      fontFamily: "Poppins_600SemiBold",
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
    form: { gap: 8 },
    label: {
      color: nwcColors.foreground,
      fontSize: 12,
      lineHeight: 17,
      fontFamily: "Poppins_600SemiBold",
    },
    inputFrame: {
      minHeight: 55,
      paddingHorizontal: 13,
      gap: 9,
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 8,
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceRaised,
    },
    inputError: { borderColor: nwcColors.error },
    input: {
      flex: 1,
      minHeight: 53,
      color: nwcColors.foreground,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Poppins_600SemiBold",
    },
    error: {
      color: nwcColors.error,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: "Poppins_600SemiBold",
    },
    secondaryActions: { gap: 8 },
    demo: {
      minHeight: 38,
      paddingHorizontal: 10,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "space-between",
      flexDirection: "row",
      backgroundColor: nwcColors.surfaceRaised,
    },
    demoText: {
      color: nwcColors.info,
      fontSize: 10,
      lineHeight: 14,
      fontFamily: "Poppins_600SemiBold",
    },
    loading: {
      minHeight: 42,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: nwcColors.surfaceNavyTint,
      borderRadius: 14,
    },
    loadingText: {
      color: nwcColors.info,
      fontSize: 11,
      lineHeight: 15,
      fontFamily: "Poppins_700Bold",
    },
    support: {
      paddingTop: 18,
      borderTopWidth: 1,
      borderTopColor: nwcColors.border,
      color: nwcColors.muted,
      textAlign: "center",
      fontSize: 11,
      lineHeight: 18,
      fontFamily: "Poppins_500Medium",
    },
  });
