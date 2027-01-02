import { createContext, useContext } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";

export const ConnectionContext = createContext<{
  status: "slow" | "offline";
  dismiss: () => void;
} | null>(null);

// Native modals draw above the root view. Each surface reads the same notice.
export function ConnectionNotice() {
  const notice = useContext(ConnectionContext);
  const status = notice?.status;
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
        onPress={notice.dismiss}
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
