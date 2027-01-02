import NetInfo from "@react-native-community/netinfo";
import { onlineManager } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore, type PropsWithChildren } from "react";
import { AppState } from "react-native";
import { ConnectionLayer } from "@/src/shared/ui/connection-notice";
import { connectionStatus } from "@/src/infrastructure/api/connection-status";

export function ConnectionProvider({ children }: PropsWithChildren) {
  useEffect(() => {
    const refresh = () => {
      void NetInfo.refresh().catch(() => {
        // A failed status check is inconclusive. Allow the next reading to start a fresh check.
        connectionStatus.setOnline(null);
      });
    };
    connectionStatus.setActive(AppState.currentState !== "background");
    const stopChecking = connectionStatus.onRecheck(refresh);
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online =
        state.isConnected === false ? false : state.isInternetReachable;
      connectionStatus.setOnline(online);
      onlineManager.setOnline(connectionStatus.isOnline());
    });
    const app = AppState.addEventListener("change", (state) => {
      connectionStatus.setActive(state === "active");
      if (state === "active") refresh();
    });
    return () => {
      connectionStatus.setActive(false);
      stopChecking();
      app.remove();
      unsubscribe();
    };
  }, []);
  const status = useSyncExternalStore(
    connectionStatus.subscribe,
    connectionStatus.snapshot,
    connectionStatus.snapshot,
  );
  return (
    <ConnectionLayer status={status} dismiss={connectionStatus.dismiss}>
      {children}
    </ConnectionLayer>
  );
}
