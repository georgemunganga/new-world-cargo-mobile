import "./scripts/load-env.js";
import type { ExpoConfig } from "expo/config";

// Keep internal updates isolated from Play Store releases.
const previewId = "ec25eeec-6f29-46f8-8cfd-b57f04505295";
const deviceTest = process.env.EXPO_PUBLIC_NWC_DEVICE_TEST === "1" || process.env.EAS_BUILD_PROFILE === "device-qa";
if (deviceTest && (process.env.EXPO_PUBLIC_APP_ENV !== "staging" ||
    process.env.EAS_BUILD_PROFILE === "production" ||
    process.env.EXPO_PUBLIC_EXPO_PROJECT_ID !== previewId)) {
  throw new Error("Device QA requires the staging API and internal Expo project.");
}
const isPreview = deviceTest || (
  !["production", "staging"].includes(process.env.EAS_BUILD_PROFILE ?? "") &&
  !["production", "staging"].includes(process.env.EXPO_PUBLIC_APP_ENV ?? "") &&
  (!process.env.EXPO_PUBLIC_EXPO_PROJECT_ID || process.env.EXPO_PUBLIC_EXPO_PROJECT_ID === previewId));
const bundleId = "com.nwcargo.app";
const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
// Reject incomplete store builds before they can reach users.
if (process.env.EAS_BUILD_PROFILE === "production" || process.env.EXPO_PUBLIC_APP_ENV === "production") {
  if (process.env.EXPO_PUBLIC_APP_ENV !== "production" ||
      process.env.EXPO_PUBLIC_NWC_DEVICE_TEST === "1" ||
      process.env.EXPO_PUBLIC_EXPO_PROJECT_ID === previewId ||
      process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") !== "https://api.newworldcargo.com/api/v1" ||
      process.env.EXPO_PUBLIC_PUBLIC_TRACKING_BASE_URL?.replace(/\/+$/, "") !== "https://api.newworldcargo.com/api/v1" ||
      process.env.EXPO_PUBLIC_ADMIN_API_BASE_URL?.replace(/\/+$/, "") !== "https://admin.newworldcargo.com/api/v1") {
    throw new Error("Production requires the approved NWC API hosts and a non-QA Expo project.");
  }
  const missing = [
    !googleMapsApiKey.trim() && "EXPO_PUBLIC_GOOGLE_MAPS_API_KEY",
    !process.env.EXPO_PUBLIC_EXPO_PROJECT_ID?.trim() && "EXPO_PUBLIC_EXPO_PROJECT_ID",
  ].filter(Boolean);
  if (missing.length) throw new Error(`Missing production build configuration: ${missing.join(", ")}`);
}

const env = {
  appName: process.env.EXPO_PUBLIC_APP_NAME ?? "Newworld Cargo",
  appSlug: process.env.EXPO_PUBLIC_APP_SLUG ?? "nwcargo-mobile",
  scheme: process.env.EXPO_PUBLIC_APP_SCHEME ?? "nwcargo",
  version: process.env.EXPO_PUBLIC_APP_VERSION ?? "1.0.0",
  runtimeVersion: process.env.EXPO_PUBLIC_RUNTIME_VERSION ?? "1.0.0",
  iosBuildNumber: process.env.EXPO_PUBLIC_IOS_BUILD_NUMBER ?? "1",
  androidVersionCode: Number(
    process.env.EXPO_PUBLIC_ANDROID_VERSION_CODE ?? "1",
  ),
  iosBundleId: bundleId,
  androidPackage: deviceTest ? "com.nwcargo.app.preview.qa" : bundleId,
  expoProjectId: isPreview ? previewId : process.env.EXPO_PUBLIC_EXPO_PROJECT_ID,
};

const config: ExpoConfig = {
  name: deviceTest ? "NWC Customer QA" : isPreview ? "NWC Customer Preview" : env.appName,
  slug: env.appSlug,
  version: env.version,
  runtimeVersion: isPreview ? { policy: "fingerprint" } : env.runtimeVersion,
  ...(isPreview ? {
    owner: "greenwebbdevs-team",
    updates: {
      enabled: true,
      url: "https://u.expo.dev/" + previewId,
      checkAutomatically: "ON_LOAD",
      fallbackToCacheTimeout: 0,
    },
  } : { updates: { enabled: false } }),
  orientation: "portrait",
  icon: "./assets/images/launcher-yellow.png",
  scheme: isPreview ? "nwcargo-preview" : Array.from(new Set([env.scheme, "nwcargo", "newworldcargo"])),
  userInterfaceStyle: "automatic",
  newArchEnabled: true,
  ios: {
    supportsTablet: true,
    bundleIdentifier: env.iosBundleId,
    buildNumber: env.iosBuildNumber,
    config: googleMapsApiKey ? { googleMapsApiKey } : {},
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription:
        "Allow Newworld Cargo to attach cargo evidence photos.",
      NSPhotoLibraryUsageDescription:
        "Allow Newworld Cargo to select profile photos and support evidence.",
      NSLocationWhenInUseUsageDescription:
        "Allow Newworld Cargo to help choose pickup and delivery locations.",
      NSContactsUsageDescription:
        "Allow Newworld Cargo to fill delivery contact details from your phone contacts.",
    },
  },
  android: {
    adaptiveIcon: {
      backgroundColor: "#FFC83D",
      foregroundImage: "./assets/images/launcher-foreground.png",
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    package: env.androidPackage,
    versionCode:
      Number.isFinite(env.androidVersionCode) && env.androidVersionCode > 0
        ? env.androidVersionCode
        : 1,
    config: googleMapsApiKey
      ? { googleMaps: { apiKey: googleMapsApiKey } }
      : {},
    permissions: [
      "POST_NOTIFICATIONS",
      "CAMERA",
      "ACCESS_FINE_LOCATION",
      "ACCESS_COARSE_LOCATION",
      "READ_CONTACTS",
    ],
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.WRITE_CONTACTS",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.ACCESS_BACKGROUND_LOCATION",
    ],
    intentFilters: isPreview ? [] : [
      {
        action: "VIEW",
        autoVerify: true,
        data: [
          { scheme: "https", host: "app.newworldcargo.com" },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
      {
        action: "VIEW",
        data: Array.from(new Set([env.scheme, "nwcargo", "newworldcargo"]), (scheme) => ({ scheme })),
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/images/favicon.png",
  },
  extra: {
    previewWithoutMaps: isPreview && !googleMapsApiKey.trim(),
    eas: env.expoProjectId ? { projectId: env.expoProjectId } : undefined,
  },
  plugins: [
    [
      "expo-image-picker",
      {
        cameraPermission:
          "Allow Newworld Cargo to scan shipment labels and attach cargo evidence.",
        microphonePermission: false,
      },
    ],
    "@react-native-community/datetimepicker",
    "expo-router",
    "expo-font",
    "expo-video",
    "expo-web-browser",
    ["expo-audio", { microphonePermission: false, recordAudioAndroid: false }],
    [
      "expo-secure-store",
      {
        configureAndroidBackup: true,
        faceIDPermission:
          "Allow $(PRODUCT_NAME) to securely access your Newworld Cargo account.",
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/images/launcher-foreground.png",
        imageWidth: 360,
        resizeMode: "contain",
        backgroundColor: "#FFC83D",
        dark: { backgroundColor: "#FFC83D" },
      },
    ],
    [
      "expo-build-properties",
      {
        android: {
          buildArchs: ["armeabi-v7a", "arm64-v8a"],
          minSdkVersion: 24,
          compileSdkVersion: 36,
          targetSdkVersion: 36,
        },
      },
    ],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
