import { useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
} from "react-native";
import { NwcWordmark } from "./nwc-wordmark";
import { useNwcColors } from "./use-nwc-colors";

// A continuous native loop keeps running during JS work without holding up lists.
export function useLoadingProgress(duration: number) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let alive = true;
    let changed = false;
    let loop: Animated.CompositeAnimation | undefined;
    const configure = (reduced: boolean) => {
      if (!alive) return;
      loop?.stop();
      progress.setValue(0);
      if (reduced) return;
      loop = Animated.loop(
        Animated.timing(progress, {
          toValue: 1,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
          isInteraction: false,
        }),
      );
      loop.start();
    };
    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (reduced) => {
        changed = true;
        configure(reduced);
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!changed) configure(reduced);
      })
      .catch(() => {});
    return () => {
      alive = false;
      listener.remove();
      loop?.stop();
    };
  }, [duration, progress]);
  return progress;
}

export function LoadingRing({
  label = "Loading",
  size = 38,
}: {
  label?: string;
  size?: number;
}) {
  const colors = useNwcColors();
  const progress = useLoadingProgress(820);
  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });
  const circle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: Math.max(2.5, size / 10),
  };
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
    >
      <View style={[circle, { borderColor: colors.primary, opacity: 0.2 }]} />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          circle,
          {
            borderColor: colors.primary,
            borderLeftColor: "transparent",
            transform: [{ rotate }],
          },
        ]}
      />
    </View>
  );
}

export function ScreenLoader({
  label,
  branded = false,
}: {
  label?: string;
  branded?: boolean;
}) {
  const colors = useNwcColors();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.surface,
        alignItems: "center",
        justifyContent: "center",
        gap: 28,
      }}
    >
      {branded && (
        <NwcWordmark
          style={{ width: 154, height: 62, tintColor: colors.primary }}
        />
      )}
      <LoadingRing label={label} />
    </View>
  );
}
