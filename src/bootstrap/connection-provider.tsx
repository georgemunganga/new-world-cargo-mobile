import NetInfo from "@react-native-community/netinfo";
import { onlineManager } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore, type PropsWithChildren } from "react";
import { AppState } from "react-native";
import { ConnectionContext } from "@/src/shared/ui/connection-notice";
import { connectionStatus } from "@/src/infrastructure/api/connection-status";

export function ConnectionProvider({ children }: PropsWithChildren) {
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online =
        state.isConnected !== false && state.isInternetReachable !== false;
      onlineManager.setOnline(online);
      connectionStatus.setOnline(online);
    });
    const stopChecking = connectionStatus.onFailure(() => {
      void NetInfo.refresh().catch(() => {});
    });
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") void NetInfo.refresh().catch(() => {});
    });
    return () => {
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
    <ConnectionContext.Provider
      value={status ? { status, dismiss: connectionStatus.dismiss } : null}
    >
      {children}
    </ConnectionContext.Provider>
  );
}
