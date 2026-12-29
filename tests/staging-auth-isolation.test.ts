import { afterEach, expect, it, vi } from "vitest";
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
it.each(["development", "staging", undefined])("isolates preview sessions for %s", async (mode) => {
  vi.stubEnv("EXPO_PUBLIC_APP_ENV", mode);
  vi.stubEnv("EXPO_PUBLIC_API_BASE_URL", "https://example.invalid");
  vi.resetModules();
  const { mobileEnv, environmentKey } = await import("../src/infrastructure/config/env");
  for (const url of [mobileEnv.apiBaseUrl, mobileEnv.adminApiBaseUrl, mobileEnv.publicTrackingBaseUrl]) {
    expect(url).toBe("https://staging.newworldcargo.com/api/v1");
  }
  expect(environmentKey("session")).toBe("staging.session");
});
it("preserves explicit release overrides and storage keys", async () => {
  vi.stubEnv("EXPO_PUBLIC_APP_ENV", "production");
  vi.stubEnv("EXPO_PUBLIC_API_BASE_URL", "https://example.invalid/");
  vi.resetModules();
  const { mobileEnv, environmentKey } = await import("../src/infrastructure/config/env");
  expect(mobileEnv.apiBaseUrl).toBe("https://example.invalid");
  expect(environmentKey("session")).toBe("session");
});
