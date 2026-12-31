import { minimumTouchTarget } from "@/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/ui/use-nwc-colors";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppIcon } from "@/ui/app-icon";
import { AppNotice, SecondaryButton } from "@/ui/nwc-ui";

type CustomerConfirmationDialogProps = {
  visible: boolean;
  title: string;
  detail: string;
  approveLabel: string;
  tone?: "primary" | "danger";
  actionError?: string;
  submitting?: boolean;
  onApprove: () => void;
  onDismiss: () => void;
};

export function CustomerConfirmationDialog({
  visible,
  title,
  detail,
  approveLabel,
  tone = "primary",
  actionError,
  submitting = false,
  onApprove,
  onDismiss,
}: CustomerConfirmationDialogProps) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const insets = useSafeAreaInsets();
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={submitting ? () => {} : onDismiss}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Dismiss ${title}`}
          disabled={submitting}
          onPress={submitting ? () => {} : onDismiss}
          style={[styles.dismiss, minimumTouchTarget]}
        />
        <View
          accessibilityViewIsModal
          style={[styles.dialog, { marginBottom: Math.max(insets.bottom, 18) }]}
        >
          <View style={[styles.icon, tone === "danger" && styles.iconDanger]}>
            <AppIcon
              name={tone === "danger" ? "alert-circle-outline" : "check-circle"}
              size={24}
              color={tone === "danger" ? nwcColors.error : nwcColors.primaryInk}
            />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.detail}>{detail}</Text>
          {actionError ? <AppNotice tone="error" message={actionError} /> : null}
          <View style={styles.actions}>
            <SecondaryButton
              label="Cancel"
              onPress={onDismiss}
              disabled={submitting}
              style={styles.action}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={submitting ? "Please wait" : approveLabel}
              accessibilityState={{ disabled: submitting, busy: submitting }}
              disabled={submitting}
              activeOpacity={0.78}
              onPress={onApprove}
              style={[
                [styles.approve, tone === "danger" && styles.approveDanger, submitting && styles.approveDisabled],
                minimumTouchTarget,
              ]}
            >
                <Text
                style={[
                  styles.approveText,
                  tone === "danger" && styles.approveTextDanger,
                ]}
              >
                  {submitting ? "Please wait…" : approveLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "flex-end",
      paddingHorizontal: 20,
      backgroundColor: "rgba(1,38,66,0.42)",
    },
    dismiss: { ...StyleSheet.absoluteFillObject },
    dialog: {
      position: "relative",
      alignItems: "center",
      borderRadius: 28,
      padding: 20,
      gap: 9,
      backgroundColor: nwcColors.surfaceElevated,
    },
    icon: {
      width: 50,
      height: 50,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: nwcColors.primary,
    },
    iconDanger: { backgroundColor: nwcColors.surfaceRaised },
    title: {
      color: nwcColors.foreground,
      fontSize: 19,
      lineHeight: 25,
      textAlign: "center",
      fontFamily: "Poppins_600SemiBold",
    },
    detail: {
      color: nwcColors.muted,
      fontSize: 12,
      lineHeight: 18,
      textAlign: "center",
      fontFamily: "Poppins_500Medium",
    },
    actions: { width: "100%", marginTop: 5, flexDirection: "row", gap: 9 },
    action: { minHeight: 44, flex: 1 },
    approve: {
      flex: 1,
      minHeight: 50,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
      backgroundColor: nwcColors.primary,
    },
    approveDanger: { backgroundColor: nwcColors.error },
    approveDisabled: { opacity: 0.62 },
    approveText: {
      color: nwcColors.primaryInk,
      fontSize: 13,
      lineHeight: 18,
      textAlign: "center",
      fontFamily: "Poppins_600SemiBold",
    },
    approveTextDanger: { color: nwcColors.white },
  });
