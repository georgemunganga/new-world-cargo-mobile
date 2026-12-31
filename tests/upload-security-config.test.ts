import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe("P0.1 upload allowlist deployment isolation", () => {
  it.each([["staging", "https://staging-storage.invalid"], ["development", "https://staging-storage.invalid"], ["production", "https://production-storage.invalid"]])("uses only the %s environment allowlist", async (environment, expected) => {
    vi.stubEnv("EXPO_PUBLIC_APP_ENV", environment);
    vi.stubEnv("EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS", "https://staging-storage.invalid");
    vi.stubEnv("EXPO_PUBLIC_PRODUCTION_UPLOAD_ORIGINS", "https://production-storage.invalid");
    const { mobileEnv } = await import("../src/infrastructure/config/env");
    expect(mobileEnv.uploadStorageOrigins).toBe(expected);
  });
  it("does not fall back to production storage in staging", async () => {
    vi.stubEnv("EXPO_PUBLIC_APP_ENV", "staging");
    vi.stubEnv("EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS", "");
    vi.stubEnv("EXPO_PUBLIC_PRODUCTION_UPLOAD_ORIGINS", "https://production-storage.invalid");
    const { mobileEnv } = await import("../src/infrastructure/config/env");
    expect(mobileEnv.uploadStorageOrigins).toBe("");
  });
});
