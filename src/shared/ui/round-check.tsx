import { View } from "react-native";
import { AppIcon } from "./app-icon";
import { useNwcColors } from "./use-nwc-colors";

// The parent row owns the touch target, role and checked state.
export function RoundCheck({
  checked,
  size = 22,
}: {
  checked: boolean;
  size?: number;
}) {
  const colors = useNwcColors();
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: checked ? colors.primary : colors.muted,
        backgroundColor: checked ? colors.primary : "transparent",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {checked && (
        <AppIcon
          name="check"
          size={Math.round(size * 0.74)}
          color={colors.primaryInk}
        />
      )}
    </View>
  );
}
