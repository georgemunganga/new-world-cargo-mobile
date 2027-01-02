import { useNwcColors, type NwcPalette } from "@/src/shared/ui/use-nwc-colors";
import { createContext, useContext, useMemo } from "react";
import {
  Animated,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useLoadingProgress } from "./screen-loader";

const Pulse = createContext<Animated.AnimatedInterpolation<number> | undefined>(
  undefined,
);

export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const colors = useNwcColors();
  const opacity = useContext(Pulse);
  return (
    <Animated.View
      style={[
        { backgroundColor: colors.border, borderRadius: 8 },
        style,
        { opacity: opacity ?? 1 },
      ]}
    />
  );
}

export function SkeletonGroup({
  children,
  style,
  label = "Loading content",
}: React.PropsWithChildren<{ style?: StyleProp<ViewStyle>; label?: string }>) {
  const progress = useLoadingProgress(1150);
  const pulse = useMemo(
    () =>
      progress.interpolate({
        inputRange: [0, 0.1, 0.4, 0.5, 0.6, 0.9, 1],
        outputRange: [1, 0.94, 0.42, 0.34, 0.42, 0.94, 1],
      }),
    [progress],
  );
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={[{ gap: 12 }, style]}
    >
      <Pulse.Provider value={pulse}>{children}</Pulse.Provider>
    </View>
  );
}
export function ListSkeleton({
  kind = "row",
  count = 3,
}: {
  kind?: "row" | "shipment" | "invoice";
  count?: number;
}) {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <SkeletonGroup label={`Loading ${kind === "row" ? "items" : `${kind}s`}`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.card}>
          <View style={styles.row}>
            <Skeleton style={{ width: 44, height: 44, borderRadius: 14 }} />
            <View style={{ flex: 1, gap: 10 }}>
              <Skeleton style={{ width: "70%", height: 17 }} />
              <Skeleton style={{ width: "45%", height: 12 }} />
            </View>
            {kind === "invoice" ? (
              <Skeleton style={{ width: 62, height: 22 }} />
            ) : null}
          </View>
          {kind === "shipment" ? (
            <>
              <Skeleton style={{ height: 12, width: "90%" }} />
              <Skeleton style={{ height: 12, width: "65%" }} />
              <Skeleton style={{ height: 30, width: "100%" }} />
            </>
          ) : null}
        </View>
      ))}
    </SkeletonGroup>
  );
}
export function MapSkeleton({
  height = 176,
  fill = false,
}: {
  height?: number;
  fill?: boolean;
}) {
  const nwcColors = useNwcColors();

  return (
    <View
      pointerEvents="none"
      style={[
        {
          height: fill ? undefined : height,
          overflow: "hidden",
          borderRadius: 24,
          backgroundColor: nwcColors.surface,
        },
        fill && StyleSheet.absoluteFillObject,
      ]}
    >
      <SkeletonGroup label="Loading map" style={{ flex: 1, padding: 18 }}>
        <View style={{ flex: 1, flexDirection: "row", gap: 18 }}>
          <Skeleton style={{ flex: 1 }} />
          <Skeleton style={{ flex: 2 }} />
        </View>
        <Skeleton style={{ height: 14 }} />
        <View style={{ flex: 1, flexDirection: "row", gap: 20 }}>
          <Skeleton style={{ flex: 2 }} />
          <Skeleton style={{ flex: 1 }} />
        </View>
      </SkeletonGroup>
    </View>
  );
}
export function ProfileSkeleton() {
  const nwcColors = useNwcColors();
  const styles = createThemedStyles_styles(nwcColors);

  return (
    <SkeletonGroup label="Loading profile">
      <View style={styles.row}>
        <Skeleton style={{ width: 72, height: 72, borderRadius: 36 }} />
        <View style={{ flex: 1, gap: 12 }}>
          <Skeleton style={{ height: 22, width: "70%" }} />
          <Skeleton style={{ height: 14, width: "50%" }} />
        </View>
      </View>
      <Skeleton style={{ height: 56 }} />
      <Skeleton style={{ height: 56 }} />
      <Skeleton style={{ height: 56 }} />
    </SkeletonGroup>
  );
}
export function TrackingSkeleton() {
  return (
    <View style={{ gap: 20 }}>
      <MapSkeleton height={328} />
      <View style={{ paddingHorizontal: 20, gap: 16 }}>
        <ListSkeleton kind="shipment" count={1} />
        <ListSkeleton count={2} />
      </View>
    </View>
  );
}
export function InvoiceSkeleton() {
  return (
    <View style={{ gap: 18 }}>
      <SkeletonGroup label="Loading balance">
        <Skeleton style={{ height: 150, borderRadius: 24 }} />
        <Skeleton style={{ height: 74, borderRadius: 18 }} />
      </SkeletonGroup>
      <ListSkeleton kind="invoice" />
    </View>
  );
}
const createThemedStyles_styles = (nwcColors: NwcPalette) =>
  StyleSheet.create({
    card: {
      borderRadius: 20,
      borderWidth: 1,
      borderColor: nwcColors.border,
      padding: 20,
      gap: 16,
      backgroundColor: nwcColors.surface,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
  });
