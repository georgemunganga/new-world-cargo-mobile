import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
  type PropsWithChildren,
} from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AppIcon } from "./app-icon";
import { PrimaryButton } from "./nwc-ui";
import { Text } from "./typography";
import { useNwcColors } from "./use-nwc-colors";

type Connection = {
  status: "slow" | "offline" | null;
  dismiss: () => void;
};
type Host = Connection & {
  active?: symbol;
  register: (id: symbol) => () => void;
};
const ConnectionContext = createContext<Host | null>(null);

// Present from the topmost native sheet, or from the root if there is no sheet.
// Keeping a single presenter avoids stacked alerts and duplicate Back actions.
export function ConnectionLayer({
  children,
  status,
  dismiss,
}: PropsWithChildren<Connection>) {
  const [hosts, setHosts] = useState<symbol[]>([]);
  const register = useCallback((id: symbol) => {
    setHosts((current) => [...current, id]);
    return () => setHosts((current) => current.filter((host) => host !== id));
  }, []);
  const active = hosts[hosts.length - 1];
  return (
    <ConnectionContext.Provider value={{ active, register, status, dismiss }}>
      {children}
      {!active && status && (
        <ConnectionDialog status={status} dismiss={dismiss} />
      )}
    </ConnectionContext.Provider>
  );
}

export function ConnectionNotice() {
  const host = useContext(ConnectionContext);
  const [id] = useState(() => Symbol("connection host"));
  const register = host?.register;
  useLayoutEffect(() => register?.(id), [id, register]);
  if (!host?.status || host.active !== id) return null;
  return <ConnectionDialog status={host.status} dismiss={host.dismiss} />;
}

function ConnectionDialog({ status, dismiss }: Connection) {
  const colors = useNwcColors();
  const offline = status === "offline";
  const title = offline
    ? "You\u2019re offline"
    : "Still waiting for a response";
  const message = offline
    ? "Check your Wi-Fi or mobile data."
    : "This is taking longer than usual. You can close this message while we wait.";
  return (
    <Modal
      transparent
      visible
      animationType="fade"
      statusBarTranslucent
      onRequestClose={dismiss}
    >
      <View style={styles.scrim}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessible={false}
          onPress={dismiss}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={dismiss}
          style={[styles.card, { backgroundColor: colors.surface }]}
        >
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={styles.content}
          >
            <View style={[styles.icon, { backgroundColor: colors.primary }]}>
              <AppIcon
                name={offline ? "wifi-off" : "clock-outline"}
                size={26}
                color={colors.brandNavy}
              />
            </View>
            <View
              accessible
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              accessibilityLabel={title + ". " + message}
            >
              <Text style={[styles.title, { color: colors.foreground }]}>
                {title}
              </Text>
              <Text style={[styles.message, { color: colors.muted }]}>
                {message}
              </Text>
            </View>
            <PrimaryButton
              label="Got it"
              onPress={dismiss}
              style={styles.button}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 22,
    backgroundColor: "rgba(1, 26, 48, 0.46)",
  },
  card: {
    width: "100%",
    maxWidth: 370,
    maxHeight: "90%",
    borderRadius: 28,
    overflow: "hidden",
  },
  content: { padding: 22, alignItems: "center" },
  icon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    textAlign: "center",
    fontFamily: "Poppins_700Bold",
    fontSize: 21,
    lineHeight: 29,
  },
  message: {
    textAlign: "center",
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 7,
  },
  button: { alignSelf: "stretch", marginTop: 22 },
});
