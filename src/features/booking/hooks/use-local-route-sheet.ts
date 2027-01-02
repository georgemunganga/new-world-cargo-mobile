import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  PanResponder,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  routeSheetHeight,
  settleRouteSheet,
  type RouteSnap,
} from "../local-delivery-route-sheet";

export function useLocalRouteSheet(
  editing: boolean,
  onDismissEditor: () => void,
  initialSnap: RouteSnap = "compact",
  compactHeight?: number,
  allowTallCompact=false,
) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [snap, setSnap] = useState<RouteSnap>(initialSnap);
  const [keyboardTop, setKeyboardTop] = useState<number>();
  const [dragging, setDragging] = useState(false);
  const full = routeSheetHeight("full", height, insets.top);
  const available = routeSheetHeight(allowTallCompact&&snap==="compact"?"full":snap, height, insets.top, keyboardTop);
  const visible =
    snap === "compact" && compactHeight
      ? Math.min(available, compactHeight)
      : available;
  const lift = keyboardTop == null ? 0 : Math.max(0, height - keyboardTop);
  const size = useRef(new Animated.Value(visible)).current;
  const start = useRef(visible);
  const latest = useRef({ snap, editing, onDismissEditor, full });
  latest.current = { snap, editing, onDismissEditor, full };
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      (e) => setKeyboardTop(e.endCoordinates.screenY),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardTop(undefined),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  useEffect(() => {
    if (dragging) return;
    const animation = Animated.spring(size, {
      toValue: visible,
      useNativeDriver: false,
      overshootClamping: true,
      stiffness: 350,
      damping: 35,
      mass: 0.9,
    });
    animation.start();
    return () => animation.stop();
  }, [size, visible, dragging]);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          Math.abs(g.dy) > 5 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderGrant: () => {
          size.stopAnimation((v) => {
            start.current = v;
          });
          setDragging(true);
        },
        onPanResponderMove: (_, g) =>
          size.setValue(
            Math.min(latest.current.full, Math.max(0, start.current - g.dy)),
          ),
        onPanResponderRelease: (_, g) => {
          const state = latest.current;
          const next = settleRouteSheet(state.snap, g.dy, g.vy, state.editing);
          if (next !== "full") {
            Keyboard.dismiss();
            state.onDismissEditor();
          }
          setSnap(next);
          setDragging(false);
        },
        onPanResponderTerminate: () => setDragging(false),
      }),
    [size],
  );
  return {
    snap,
    setSnap,
    panHandlers: responder.panHandlers,
    sheetStyle: {
      height: size,
      bottom: lift,
      maxHeight: Math.max(0, height - lift - insets.top - 8),
    },
    mapInset:
      snap === "hidden"
        ? Math.max(16, insets.bottom) + 68
        : Math.min(
            compactHeight || Infinity,
            routeSheetHeight(allowTallCompact?"full":"compact", height, insets.top),
          ),
    keyboardOpen: lift > 0,
  };
}
