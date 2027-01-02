import { useEffect, useState, useRef } from "react";
import { AppState, } from "react-native";
import { Text } from "@/src/shared/ui/typography";
import { useIsFocused } from "@react-navigation/native";
import { useCustomerAuth } from "@/src/features/auth/state/customer-auth";
import { useCustomerQuery } from "@/src/features/data/use-customer-query";
import { customerDashboardQuery } from "@/src/infrastructure/laravel/customer-dashboard";
import { apiClient } from "@/src/infrastructure/api/client";
import { SecondaryButton, Card } from "@/src/shared/ui/nwc-ui";
import { useSignals } from "./service-signal";
import { authorizedPoint, type PositionResponse } from "../location-point";

type Fix = NonNullable<ReturnType<typeof authorizedPoint>>;
export function useLivePosition(shipmentId: string, enabled: boolean) {
  const focused = useIsFocused();
  const { customer } = useCustomerAuth();
  const { connected, listeners } = useSignals();
  const visible = enabled && focused && connected && !!customer;
  const dashboard = useCustomerQuery({
    ...customerDashboardQuery(customer?.id),
    enabled: visible,
    staleTime: 0,
    refetchInterval: visible ? 15000 : false,
  });
  const match =
    visible && !dashboard.isStale && !dashboard.isError
      ? dashboard.data?.stops.find(
          (row) => String(row.shipmentId) === shipmentId,
        )
      : undefined;
  const id = match?.id;
  const key = id
    ? customer?.id + "-" + shipmentId + "-" + id + "-" + match?.state
    : "";
  const [result, set] = useState<{ key: string; point?: Fix; message: string }>(
    { key: "", message: "" },
  );
  const [watching, watch] = useState("");
  const [age, tick] = useState(0);
  const once = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    if (!id || !key) {
      watch("");
      set({ key: "", message: "" });
      return;
    }
    let open = true,
      reading = false,
      queued = false,
      watchAgain = false,
      latest = 0,
      waiting = false;
    let timeout: ReturnType<typeof setTimeout>,
      expiry: ReturnType<typeof setTimeout>,
      renew: ReturnType<typeof setInterval> | undefined;
    let requestId = "",
      deadline = 0;
    const live = watching === key;
    const post = async <T,>(op: string, body: object = {}) =>
      (
        await apiClient.post<{ data: T }>(
          "/api/v1/mobile/customer/assignments/" + id + "/location/" + op,
          body,
        )
      ).data;
    const valid = () => open && AppState.currentState === "active";
    function display(point?: Fix, message = "Location unavailable") {
      if (!valid() || (point && point.capturedAt < latest)) return;
      clearTimeout(expiry);
      if (point) {
        latest = point.capturedAt;
        tick(Math.max(0, Math.floor(Date.now() / 1000) - latest));
        expiry = setTimeout(
          () => display(),
          Math.max(0, point.until - performance.now()),
        );
      }
      set({ key, point, message });
    }
    async function read(op: "watch" | "snapshot") {
      if (!valid()) return;
      if (reading) {
        queued = true;
        watchAgain ||= op === "watch";
        return;
      }
      reading = true;
      const sent = performance.now();
      try {
        const data = await post<PositionResponse>("live/" + op);
        display(
          authorizedPoint(data, sent, performance.now()),
          "Waiting for a fresh position",
        );
      } catch {
        if (valid()) {
          display();
          watch("");
          queued = false;
          clearInterval(renew);
        }
      } finally {
        reading = false;
        if (queued && valid()) {
          queued = false;
          const next = watchAgain;
          watchAgain = false;
          void read(next ? "watch" : "snapshot");
        }
      }
    }
    const receive = async (event: Record<string, unknown>) => {
      if (!valid()) return;
      if (live && event.type === "location.changed") {
        void read("snapshot");
        return;
      }
      if (
        live ||
        event.type !== "location.ready" ||
        !requestId ||
        requestId !== event.requestId ||
        !event.envelope
      )
        return;
      requestId = "";
      try {
        const data = await post<PositionResponse>("read", {
          envelope: event.envelope,
        });
        if (!waiting) return;
        display(authorizedPoint(data, 0, performance.now(), deadline));
      } catch {
        display();
      } finally {
        waiting = false;
        clearTimeout(timeout);
      }
    };
    listeners.add(receive);
    if (live) {
      display(undefined, "Checking live position…");
      void read("watch");
      renew = setInterval(() => void read("watch"), 25000);
    } else {
      once.current = async () => {
        if (waiting || !valid()) return;
        waiting = true;
        display(undefined, "Requesting location…");
        timeout = setTimeout(() => {
          waiting = false;
          requestId = "";
          display();
        }, 45000);
        try {
          const response = await post<{
            requestId: string;
            assignmentId: number;
            expiresAt: number;
          }>("request");
          if (!valid() || !waiting) return;
          if (
            response.assignmentId !== id ||
            !response.requestId ||
            !(response.expiresAt > Date.now() / 1000)
          )
            throw Error();
          requestId = response.requestId;
          deadline = response.expiresAt;
          display(undefined, "Waiting for permission…");
        } catch {
          clearTimeout(timeout);
          waiting = false;
          display();
        }
      };
    }
    return () => {
      open = false;
      once.current = undefined;
      listeners.delete(receive);
      clearInterval(renew);
      clearTimeout(timeout);
      clearTimeout(expiry);
      if (live) void post("live/unwatch").catch(() => {});
    };
  }, [id, key, listeners, watching]);
  const point = key && result.key === key ? result.point : undefined;
  useEffect(() => {
    if (!point) return;
    const timer = setInterval(
      () => tick(Math.max(0, Math.floor(Date.now() / 1000) - point.capturedAt)),
      1000,
    );
    return () => clearInterval(timer);
  }, [point]);
  const live = watching === key;
  return {
    point,
    control: key ? (
      <Card>
        <Text>
          {point
            ? (age >= 30 ? "Stale location" : "Approximate position") +
              " · " +
              age +
              "s ago" +
              (point.accuracyMeters
                ? " · ±" + Math.ceil(point.accuracyMeters) + " m"
                : "")
            : result.key === key && result.message
              ? result.message
              : "A service stop is selected."}
        </Text>
        <SecondaryButton
          label={live ? "Stop viewing" : "View live position"}
          onPress={() => {
            set({ key, message: "" });
            watch(live ? "" : key);
          }}
        />
        {!live && (
          <SecondaryButton
            label="Request location once"
            onPress={() => void once.current?.()}
          />
        )}
      </Card>
    ) : null,
  };
}
