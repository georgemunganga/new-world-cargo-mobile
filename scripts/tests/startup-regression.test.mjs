import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { telemetryEndpoint } from "../../src/infrastructure/observability/telemetry-url.ts";
import { isStoredAuthSession } from "../../src/infrastructure/storage/session-validation.ts";

test("startup rejects corrupt and older incompatible cached sessions", () => {
  for (const value of [null, {}, { token: "cached" }, { token: "cached", customer: null }, { customer: "invalid" }]) {
    assert.equal(isStoredAuthSession(value), false);
  }
  assert.equal(isStoredAuthSession({ customer: { id: 1, name: "Customer", phone: "", city: "", portalEnabled: true } }), false);
});

test("startup accepts valid stored customer sessions and rejects invalid credentials", () => {
  const customer = { id: "1", name: "Customer", phone: "", city: "Lusaka", portalEnabled: true };
  assert.equal(isStoredAuthSession({ customer }), true);
  assert.equal(isStoredAuthSession({ token: "cached", csrfToken: "csrf", customer }), true);
  assert.equal(isStoredAuthSession({ token: {}, customer }), false);
  assert.equal(isStoredAuthSession({ customer: { ...customer, email: {} } }), false);
  assert.equal(isStoredAuthSession({ customer: { ...customer, verified: "yes" } }), false);
});

test("telemetry targets the backend route for versioned API bases", () => {
  assert.equal(telemetryEndpoint("https://api.newworldcargo.com/api/v1/"), "https://api.newworldcargo.com/api/v1/telemetry/events");
  assert.equal(telemetryEndpoint("https://api.newworldcargo.com/api/v1"), "https://api.newworldcargo.com/api/v1/telemetry/events");
});

test("telemetry also accepts an unversioned origin", () => {
  assert.equal(telemetryEndpoint("https://api.newworldcargo.com/"), "https://api.newworldcargo.com/api/v1/telemetry/events");
});

test("reproduces the previous production assertion failing before the first render", () => {
  const child = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e",
    'const { assertProductionEnvReady } = await import("./src/infrastructure/config/env.ts"); assertProductionEnvReady();',
  ], {
    cwd: new URL("../../", import.meta.url),
    env: { ...process.env, EXPO_PUBLIC_APP_ENV: "production", EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: "configuration-check-only", EXPO_PUBLIC_EXPO_PROJECT_ID: "" },
    encoding: "utf8",
  });
  assert.ifError(child.error);
  assert.notEqual(child.status, 0);
  assert.match(child.stderr, /Missing production mobile environment values: EXPO_PUBLIC_EXPO_PROJECT_ID/);
});

test("reproduces the exact missing configuration compiled into Play version 2", () => {
  const child = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e",
    'const { assertProductionEnvReady } = await import("./src/infrastructure/config/env.ts"); try { assertProductionEnvReady(); } catch (error) { console.log(error.message); process.exitCode = 1; }',
  ], {
    cwd: new URL("../../", import.meta.url),
    env: {
      ...process.env,
      EXPO_PUBLIC_APP_ENV: "production",
      EXPO_PUBLIC_API_MODE: "laravel",
      EXPO_PUBLIC_MAPS_PROVIDER: "native",
      EXPO_PUBLIC_PAYMENTS_PROVIDER: "laravel",
      EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: "",
      EXPO_PUBLIC_EXPO_PROJECT_ID: "",
    },
    encoding: "utf8",
  });
  assert.ifError(child.error);
  assert.equal(child.status, 1);
  assert.equal(child.stdout.trim(), "Missing production mobile environment values: EXPO_PUBLIC_GOOGLE_MAPS_API_KEY, EXPO_PUBLIC_EXPO_PROJECT_ID");
});
