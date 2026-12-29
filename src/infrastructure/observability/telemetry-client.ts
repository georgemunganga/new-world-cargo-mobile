import Constants from "expo-constants";
import { Platform } from "react-native";

import { mobileEnv } from "@/src/infrastructure/config/env";
import type { RedactableProperties } from "./redaction";
import { telemetryEndpoint } from "./telemetry-url";

export function sendTelemetry(event: string, properties: RedactableProperties) {
  if (!mobileEnv.apiBaseUrl) return;
  const safeProperties = Object.fromEntries(Object.entries(properties).filter(([key]) => !/token|password|secret|authorization|cookie|phone|email|address/i.test(key)));
  void fetch(telemetryEndpoint(mobileEnv.apiBaseUrl), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ event, appVersion: Constants.expoConfig?.version, platform: Platform.OS, properties: safeProperties }),
  }).catch(() => undefined);
}
