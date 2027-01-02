import { useEffect, useRef } from "react";
import {
  Animated,
  Switch as NativeSwitch,
  View,
  type SwitchProps,
} from "react-native";
import { useNwcColors } from "./use-nwc-colors";

// A 22 dp thumb travels 20 dp inside a 48 x 28 track, leaving 3 dp on all sides.
export function SwitchTrack({ value }: { value: boolean }) {
  const c = useNwcColors();
  const x = useRef(new Animated.Value(value ? 20 : 0)).current;
  useEffect(() => {
    const transition = Animated.timing(x, {
      toValue: value ? 20 : 0,
      duration: 155,
      useNativeDriver: true,
    });
    transition.start();
    return () => transition.stop();
  }, [value, x]);
  return (
    <View
      pointerEvents="none"
      style={{
        width: 48,
        height: 28,
        borderRadius: 14,
        padding: 3,
        backgroundColor: value ? c.primary : c.tintCAD4D8,
      }}
    >
      <Animated.View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: value ? c.brandNavy : c.white,
          transform: [{ translateX: x }],
        }}
      />
    </View>
  );
}

export function NwcSwitch(
  props: Pick<
    SwitchProps,
    | "accessibilityLabel"
    | "accessibilityHint"
    | "disabled"
    | "value"
    | "onValueChange"
  >,
) {
  // Delegate taps, swipe gestures and accessibility to the native switch.
  return (
    <View
      style={{
        width: 54,
        height: 48,
        alignItems: "center",
        justifyContent: "center",
        opacity: props.disabled ? 0.55 : 1,
      }}
    >
      <NativeSwitch
        {...props}
        hitSlop={8}
        style={{ opacity: 0.02, position: "absolute" }}
      />
      <SwitchTrack value={!!props.value} />
    </View>
  );
}
