import { ConnectionNotice } from "@/src/shared/ui/connection-notice";
import { buttonRadius, minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { Modal, StyleSheet, TouchableOpacity, View } from "react-native";
import { sectionHeadingFont, Text } from "@/src/shared/ui/typography";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppIcon } from "@/src/shared/ui/app-icon";
import { SecondaryButton } from "@/src/shared/ui/nwc-ui";

type CustomerConfirmationDialogProps = {
  visible: boolean;
  title: string;
  detail: string;
  approveLabel: string;
  dismissLabel?: string;
  tone?: "primary" | "danger";
  onApprove: () => void;
  onDismiss: () => void;
};

export function CustomerConfirmationDialog({
  visible,
  title,
  detail,
  approveLabel,
  dismissLabel = "Cancel",
  tone = "primary",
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
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Dismiss ${title}`}
          onPress={onDismiss}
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
          <View style={styles.actions}>
            <SecondaryButton
              label={dismissLabel}
              onPress={onDismiss}
              style={styles.action}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={approveLabel}
              activeOpacity={0.78}
              onPress={onApprove}
              style={[
                [styles.approve, tone === "danger" && styles.approveDanger],
                minimumTouchTarget,
              ]}
            >
              <Text
                style={[
                  styles.approveText,
                  tone === "danger" && styles.approveTextDanger,
                ]}
              >
                {approveLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
      <ConnectionNotice />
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
      fontFamily: sectionHeadingFont,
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
      borderRadius: buttonRadius,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
      backgroundColor: nwcColors.primary,
    },
    approveDanger: { backgroundColor: nwcColors.error },
    approveText: {
      color: nwcColors.primaryInk,
      fontSize: 13,
      lineHeight: 18,
      textAlign: "center",
      fontFamily: "Poppins_600SemiBold",
    },
    approveTextDanger: { color: nwcColors.white },
  });
