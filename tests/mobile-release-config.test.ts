import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import config from "../app.config";
import eas from "../eas.json";
import pkg from "../package.json";

async function storeConfig() {
  vi.stubEnv("EAS_BUILD_PROFILE", "production");
  for (const [key, value] of Object.entries(eas.build.production.env)) vi.stubEnv(key, value);
  vi.stubEnv("EXPO_PUBLIC_EXPO_PROJECT_ID", "test-store-id");
  vi.stubEnv("EXPO_PUBLIC_GOOGLE_MAPS_API_KEY", "test-maps-config");
  vi.resetModules();
  return import("../app.config")
    .then((m) => m.default)
    .finally(() => vi.unstubAllEnvs());
}

describe("mobile release configuration", () => {
  it("builds a store AAB targeting API 36 without broad media or unused sensitive permissions", () => {
    expect(eas.build.production.distribution).toBe("store");
    expect(eas.build.production.android.buildType).toBe("app-bundle");
    const buildProperties = config.plugins?.find(
      (plugin) =>
        Array.isArray(plugin) && plugin[0] === "expo-build-properties",
    );
    expect(buildProperties).toEqual([
      "expo-build-properties",
      {
        android: {
          buildArchs: ["armeabi-v7a", "arm64-v8a"],
          minSdkVersion: 24,
          compileSdkVersion: 36,
          targetSdkVersion: 36,
        },
      },
    ]);
    expect(config.android?.blockedPermissions).toEqual(
      expect.arrayContaining([
        "android.permission.RECORD_AUDIO",
        "android.permission.WRITE_CONTACTS",
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_MEDIA_VIDEO",
        "android.permission.ACCESS_BACKGROUND_LOCATION",
      ]),
    );
  });
  it("keeps customer preview updates separate from store builds", () => {
    expect(config.name).toBe("NWC Customer Preview");
    expect(config.android?.package).toBe("com.nwcargo.app");
    expect(config.ios?.bundleIdentifier).toBe("com.nwcargo.app");
    expect(config.runtimeVersion).toEqual({ policy: "fingerprint" });
    expect(config.updates?.enabled).toBe(true);
    expect(config.updates?.checkAutomatically).toBe("ON_LOAD");
    expect(config.extra?.eas.projectId).toBeTruthy();
    expect(config.updates?.url).toBe(
      "https://u.expo.dev/" + config.extra?.eas.projectId,
    );
    expect(eas.build.preview.channel).toBe("customer-preview");
    expect(eas.build.production).not.toHaveProperty("channel");
  });

  it("preserves the production application identity and signing boundary", async () => {
    const config = await storeConfig();
    expect(config.updates?.enabled).toBe(false);
    expect(config.extra?.eas.projectId).toBe("test-store-id");
    expect(config.name).toBe("Newworld Cargo");
    expect(config.slug).toBe("nwcargo-mobile");
    expect(config.scheme).toEqual(
      expect.arrayContaining(["nwcargo", "newworldcargo"]),
    );
    expect(config.version).toBe("1.0.0");
    expect(config.runtimeVersion).toBe("1.0.0");
    expect(config.ios?.bundleIdentifier).toBe("com.nwcargo.app");
    expect(config.ios?.buildNumber).toBe("1");
    expect(config.android?.package).toBe("com.nwcargo.app");
    expect(config.android?.versionCode).toBe(1);
  });

  it("declares native permission copy for production app review", () => {
    expect(config.ios?.infoPlist).toMatchObject({
      NSCameraUsageDescription: expect.stringContaining("cargo evidence"),
      NSPhotoLibraryUsageDescription: expect.stringContaining("profile photos"),
      NSLocationWhenInUseUsageDescription: expect.stringContaining(
        "pickup and delivery",
      ),
    });
    expect(config.android?.permissions).toEqual(
      expect.arrayContaining([
        "POST_NOTIFICATIONS",
        "CAMERA",
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
      ]),
    );
  });

  it("passes the configured Google Maps key to both native platforms", () => {
    if (!process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY) return;
    expect(config.ios?.config?.googleMapsApiKey).toBe(
      process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY,
    );
    expect(config.android?.config?.googleMaps?.apiKey).toBe(
      process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY,
    );
  });

  it("keeps preview and staging separate from live Laravel services", () => {
    for (const profile of [
      eas.build.preview,
      eas.build.staging,
      eas.build["device-qa"],
      eas.build.production,
    ]) {
      const production = profile === eas.build.production;
      const staging = "https://staging.newworldcargo.com/api/v1/";
      expect(profile.env.EXPO_PUBLIC_APP_ENV === "production").toBe(production);
      expect(profile.env.EXPO_PUBLIC_API_MODE).toBe("laravel");
      expect(profile.env.EXPO_PUBLIC_API_BASE_URL).toBe(
        production ? "https://api.newworldcargo.com/api/v1/" : staging,
      );
      expect(profile.env.EXPO_PUBLIC_PUBLIC_TRACKING_BASE_URL).toBe(
        production ? "https://api.newworldcargo.com/api/v1/" : staging,
      );
      expect(profile.env.EXPO_PUBLIC_ADMIN_API_BASE_URL).toBe(
        production ? "https://admin.newworldcargo.com/api/v1/" : staging,
      );
      expect(profile.env.EXPO_PUBLIC_MAPS_PROVIDER).toBe("native");
      expect(profile.env.EXPO_PUBLIC_PAYMENTS_PROVIDER).toBe("laravel");
    }
  });

  it("exposes standard build and audit scripts", () => {
    expect(pkg.scripts.quality).toBe("node scripts/mobile-quality.mjs");
    expect(pkg.scripts["release:audit"]).toBe(
      "node scripts/mobile-release-audit.mjs",
    );
    expect(pkg.scripts["build:preview:android"]).toBe(
      "eas build --profile preview --platform android",
    );
    expect(pkg.scripts["build:staging:android"]).toBe(
      "eas build --profile staging --platform android",
    );
    expect(pkg.scripts["build:production:android"]).toBe(
      "eas build --profile production --platform android",
    );
    expect(pkg.scripts["build:production:ios"]).toBe(
      "eas build --profile production --platform ios",
    );
  });

  it("does not keep unused Expo template artwork in release assets", () => {
    expect(fs.existsSync("assets/images/react-logo.png")).toBe(false);
    expect(fs.existsSync("assets/images/react-logo@2x.png")).toBe(false);
    expect(fs.existsSync("assets/images/react-logo@3x.png")).toBe(false);
    expect(fs.existsSync("assets/images/partial-react-logo.png")).toBe(false);
    expect(fs.existsSync("assets/images/splash-icon.png")).toBe(false);
  });

  it("declares customer deep-link routes for native and web links", async () => {
    const config = await storeConfig();
    expect(config.android?.intentFilters?.[0]).toMatchObject({
      action: "VIEW",
      autoVerify: true,
      category: ["BROWSABLE", "DEFAULT"],
      data: expect.arrayContaining([
        { scheme: "https", host: "app.newworldcargo.com" },
      ]),
    });
    expect(config.android?.intentFilters?.[0].data).toEqual([
      { scheme: "https", host: "app.newworldcargo.com" },
    ]);
    expect(config.android?.intentFilters?.[1]).toMatchObject({
      data: expect.arrayContaining([
        { scheme: "nwcargo" },
        { scheme: "newworldcargo" },
      ]),
    });
    expect(config.android?.intentFilters?.[1].autoVerify).not.toBe(true);
  });
});

it.each([undefined, "development", "staging", "production"])(
  "selects isolated endpoints and sessions for %s",
  async (env) => {
    vi.stubEnv("EXPO_PUBLIC_APP_ENV", env);
    vi.stubEnv(
      "EXPO_PUBLIC_API_BASE_URL",
      "https://api.newworldcargo.com/api/v1/",
    );
    vi.resetModules();
    try {
      const { mobileEnv, environmentKey } =
        await import("../src/infrastructure/config/env");
      const live = env === "production";
      const api = live
        ? "https://api.newworldcargo.com/api/v1"
        : "https://staging.newworldcargo.com/api/v1";
      expect(mobileEnv.apiBaseUrl).toBe(api);
      expect(mobileEnv.publicTrackingBaseUrl).toBe(api);
      expect(mobileEnv.adminApiBaseUrl).toBe(
        live ? "https://admin.newworldcargo.com/api/v1" : api,
      );
      expect(environmentKey("session")).toBe(
        live ? "session" : "staging.session",
      );
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  },
);
