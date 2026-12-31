export type ApiMode = "laravel";
export type AppEnvironment = "development" | "staging" | "production";

// Expo replaces only statically referenced EXPO_PUBLIC variables in native bundles.
const publicEnv: Record<string, string | undefined> = {
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  EXPO_PUBLIC_API_MODE: process.env.EXPO_PUBLIC_API_MODE,
  EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
  EXPO_PUBLIC_ADMIN_API_BASE_URL: process.env.EXPO_PUBLIC_ADMIN_API_BASE_URL,
  EXPO_PUBLIC_PUBLIC_TRACKING_BASE_URL: process.env.EXPO_PUBLIC_PUBLIC_TRACKING_BASE_URL,
  EXPO_PUBLIC_EXPO_PROJECT_ID: process.env.EXPO_PUBLIC_EXPO_PROJECT_ID,
  EXPO_PUBLIC_OBSERVABILITY_DSN: process.env.EXPO_PUBLIC_OBSERVABILITY_DSN,
  EXPO_PUBLIC_MAPS_PROVIDER: process.env.EXPO_PUBLIC_MAPS_PROVIDER,
  EXPO_PUBLIC_PAYMENTS_PROVIDER: process.env.EXPO_PUBLIC_PAYMENTS_PROVIDER,
  EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS: process.env.EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS,
  EXPO_PUBLIC_PRODUCTION_UPLOAD_ORIGINS: process.env.EXPO_PUBLIC_PRODUCTION_UPLOAD_ORIGINS,
  EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY,
};
const readPublicEnv = (key: string) => publicEnv[key]?.trim() ?? "";
const normalizeBaseUrl = (value: string) => value.replace(/\/+$/, "");
const DEFAULT_API_BASE_URL = "https://api.newworldcargo.com/api/v1";
const DEFAULT_ADMIN_API_BASE_URL = "https://admin.newworldcargo.com/api/v1";

const normalizeApiMode = (value: string): ApiMode => {
  return "laravel";
};

const normalizeAppEnvironment = (value: string): AppEnvironment => {
  if (value === "staging" || value === "production") return value;
  return "development";
};

// Preview updates can arrive without build-profile variables. Fail closed to staging.
const appEnvironment = normalizeAppEnvironment(readPublicEnv("EXPO_PUBLIC_APP_ENV"));
const production = appEnvironment === "production";
const stagingUrl = "https://staging.newworldcargo.com/api/v1";
export function environmentKey(key: string) {
  return production ? key : "staging." + key;
}

export const mobileEnv = {
  appEnvironment,
  apiMode: normalizeApiMode(readPublicEnv("EXPO_PUBLIC_API_MODE")),
  apiBaseUrl: production ? normalizeBaseUrl(readPublicEnv("EXPO_PUBLIC_API_BASE_URL") || DEFAULT_API_BASE_URL) : stagingUrl,
  adminApiBaseUrl: production ? normalizeBaseUrl(readPublicEnv("EXPO_PUBLIC_ADMIN_API_BASE_URL") || DEFAULT_ADMIN_API_BASE_URL) : stagingUrl,
  publicTrackingBaseUrl: production ? normalizeBaseUrl(readPublicEnv("EXPO_PUBLIC_PUBLIC_TRACKING_BASE_URL") || DEFAULT_API_BASE_URL) : stagingUrl,
  expoProjectId: readPublicEnv("EXPO_PUBLIC_EXPO_PROJECT_ID"),
  observabilityDsn: readPublicEnv("EXPO_PUBLIC_OBSERVABILITY_DSN"),
  mapsProvider: readPublicEnv("EXPO_PUBLIC_MAPS_PROVIDER") || "native",
  paymentsProvider: readPublicEnv("EXPO_PUBLIC_PAYMENTS_PROVIDER") || "laravel",
  // Deployment-owned exact HTTPS origins; empty permits the portal alone.
  uploadStorageOrigins: readPublicEnv(production ? "EXPO_PUBLIC_PRODUCTION_UPLOAD_ORIGINS" : "EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS"),
  googleMapsApiKey: readPublicEnv("EXPO_PUBLIC_GOOGLE_MAPS_API_KEY"),
};

export function assertProductionEnvReady() {
  if (mobileEnv.appEnvironment !== "production") return;
  const missing = [
    !mobileEnv.apiBaseUrl ? "EXPO_PUBLIC_API_BASE_URL" : "",
    !mobileEnv.adminApiBaseUrl ? "EXPO_PUBLIC_ADMIN_API_BASE_URL" : "",
    !mobileEnv.publicTrackingBaseUrl ? "EXPO_PUBLIC_PUBLIC_TRACKING_BASE_URL" : "",
    mobileEnv.apiMode !== "laravel" ? "EXPO_PUBLIC_API_MODE=laravel" : "",
    mobileEnv.mapsProvider !== "native" ? "EXPO_PUBLIC_MAPS_PROVIDER=native" : "",
    mobileEnv.paymentsProvider !== "laravel" ? "EXPO_PUBLIC_PAYMENTS_PROVIDER=laravel" : "",
    !mobileEnv.googleMapsApiKey ? "EXPO_PUBLIC_GOOGLE_MAPS_API_KEY" : "",
    !mobileEnv.expoProjectId ? "EXPO_PUBLIC_EXPO_PROJECT_ID" : "",
  ].filter(Boolean);
  if (missing.length) throw new Error(`Missing production mobile environment values: ${missing.join(", ")}`);
}
