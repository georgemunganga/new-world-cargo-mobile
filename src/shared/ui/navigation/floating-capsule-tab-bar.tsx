import { dockLayout } from "./dock-layout";
import { minimumTouchTarget } from "@/src/shared/ui/touch-target";
import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import {
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/src/shared/ui/typography";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  floatingNavigationDockHeight,
  floatingNavigationMinimumOffset,
  floatingNavigationSafeGap,
} from "@/src/shared/ui/customer-screen-layout";
import { AppIcon, type AppIconName } from "@/src/shared/ui/app-icon";

const navigationItems: Record<string, { label: string; icon: AppIconName }> = {
  index: { label: "Home", icon: "home-variant-outline" },
  shipments: { label: "Shipments", icon: "package-variant-closed" },
  bills: { label: "Bills", icon: "receipt-text-outline" },
  account: { label: "Account", icon: "account-circle-outline" },
};

export function FloatingCapsuleTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { diameter, gap, margin, showIcon, showLabel } = dockLayout(
    Math.min(width, 512),
    fontScale,
  );
  return (
    <View pointerEvents="box-none" style={styles.wrapper}>
      <View
        style={[
          styles.dock,
          {
            gap,
            justifyContent: "space-evenly",
            width: Math.min(width, 512) - 2 * margin,
            marginBottom: Math.max(
              insets.bottom + floatingNavigationSafeGap,
              floatingNavigationMinimumOffset,
            ),
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const item = navigationItems[route.name];
          if (!item) return null;
          const options = descriptors[route.key]?.options;
          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented)
              navigation.navigate(route.name as never);
          };
          const onLongPress = () =>
            navigation.emit({ type: "tabLongPress", target: route.key });
          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={
                options?.tabBarAccessibilityLabel ?? item.label
              }
              accessibilityHint={
                focused
                  ? `${item.label} tab selected`
                  : `Open ${item.label} tab`
              }
              onPress={onPress}
              onLongPress={onLongPress}
              activeOpacity={0.74}
              style={[
                minimumTouchTarget,
                styles.item,
                focused
                  ? styles.itemActive
                  : [
                      styles.itemInactive,
                      { width: diameter, height: diameter },
                    ],
              ]}
            >
              {(!focused || showIcon) && (
                <AppIcon
                  name={item.icon}
                  size={23}
                  color={focused ? nwcColors.primaryInk : nwcColors.foreground}
                />
              )}
              {focused && showLabel && (
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={styles.activeLabel}
                >
                  {item.label}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    wrapper: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: "center",
    },
    dock: {
      minHeight: floatingNavigationDockHeight,
      padding: 7,
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 37,
      backgroundColor: nwcColors.surfaceElevated,
      borderWidth: 1,
      borderColor: nwcColors.border,
      shadowColor: nwcColors.tint001624,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.15,
      shadowRadius: 14,
      elevation: 8,
    },
    item: {
      borderRadius: 29,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 6,
    },
    itemActive: {
      flex: 1,
      height: 58,
      backgroundColor: nwcColors.primary,
      paddingHorizontal: 6,
    },
    itemInactive: {
      borderWidth: 1,
      borderColor: nwcColors.border,
      backgroundColor: nwcColors.surfaceRaised,
    },
    activeLabel: {
      flexShrink: 1,
      color: nwcColors.primaryInk,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: "Poppins_800ExtraBold",
    },
  });
