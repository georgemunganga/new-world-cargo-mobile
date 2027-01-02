import NetInfo from "@react-native-community/netinfo";
import { onlineManager } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { connectionStatus } from "@/src/infrastructure/api/connection-status";

export function ConnectionMonitor() {
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online =
        state.isConnected !== false && state.isInternetReachable !== false;
      onlineManager.setOnline(online);
      connectionStatus.setOnline(online);
    });
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") void NetInfo.refresh().catch(() => {});
    });
    return () => {
      app.remove();
      unsubscribe();
    };
  }, []);
  return null;
}

// Native modals draw above the root view. Each surface reads the same notice.
export function ConnectionNotice() {
  const status = useSyncExternalStore(
    connectionStatus.subscribe,
    connectionStatus.snapshot,
    connectionStatus.snapshot,
  );
  const { top } = useSafeAreaInsets();
  if (!status) return null;
  const offline = status === "offline";
  const message = offline
    ? "You\u2019re offline. Check your Wi-Fi or mobile data."
    : "This is taking longer than usual. Please check your connection.";
  return (
    <View pointerEvents="box-none" style={[styles.layer, { top: top + 8 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        accessibilityLabel={message}
        accessibilityHint="Tap to dismiss"
        onPress={connectionStatus.dismiss}
        style={styles.card}
      >
        <MaterialCommunityIcons
          name={offline ? "wifi-off" : "clock-outline"}
          size={21}
          color="#FFCA28"
        />
        <Text style={styles.text}>{message}</Text>
        <MaterialCommunityIcons name="close" size={18} color="#fff" />
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    left: 14,
    right: 14,
    zIndex: 2100,
    elevation: 22,
    alignItems: "center",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 50,
    maxWidth: 480,
    width: "100%",
    borderRadius: 18,
    backgroundColor: "#102B50",
    elevation: 5,
  },
  text: {
    flex: 1,
    color: "#fff",
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    lineHeight: 19,
  },
});
