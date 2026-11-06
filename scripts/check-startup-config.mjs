// Run with Node 24: node --experimental-strip-types scripts/check-startup-config.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

function evaluateConfig(overrides) {
  const child = spawnSync(process.execPath, [
    "--experimental-strip-types", "--input-type=module", "-e",
    'await import("./app.config.ts");',
  ], {
    cwd: new URL("../", import.meta.url),
    env: { ...process.env, EAS_BUILD_PROFILE: "production", EXPO_PUBLIC_APP_ENV: "production", ...overrides },
    encoding: "utf8",
  });
  if (child.error) throw child.error;
  return child;
}

// A nonempty whitespace value prevents the local .env loader replacing the missing key.
const missingMaps = evaluateConfig({
  EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: " ",
  EXPO_PUBLIC_EXPO_PROJECT_ID: "00000000-0000-4000-8000-000000000001",
});
assert.notEqual(missingMaps.status, 0);
assert.match(missingMaps.stderr, /Missing production build configuration: EXPO_PUBLIC_GOOGLE_MAPS_API_KEY/);

const missingProject = evaluateConfig({
  EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: "configuration-check-only",
  EXPO_PUBLIC_EXPO_PROJECT_ID: " ",
});
assert.notEqual(missingProject.status, 0);
assert.match(missingProject.stderr, /Missing production build configuration: EXPO_PUBLIC_EXPO_PROJECT_ID/);

const configured = evaluateConfig({
  EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: "configuration-check-only",
  EXPO_PUBLIC_EXPO_PROJECT_ID: "00000000-0000-4000-8000-000000000001",
});
assert.equal(configured.status, 0, configured.stderr);
console.log("Production config checks passed: missing Maps key and project ID block the build; complete configuration loads.");
