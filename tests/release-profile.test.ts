import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";
import profiles from "../eas.json";

const previewId = "ec25eeec-6f29-46f8-8cfd-b57f04505295";
function inspect(profile: "production" | "device-qa", overrides: Record<string, string | undefined> = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("EXPO_PUBLIC_")) delete env[key];
  return spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e",
    'const {default: c}=await import("./app.config.ts"); console.log(JSON.stringify({package:c.android.package,updates:c.updates.enabled}))'],
    {encoding:"utf8", env: {...env, ...profiles.build[profile].env, EXPO_NO_DOTENV:"1", EAS_BUILD_PROFILE:profile,
      EXPO_PUBLIC_EXPO_PROJECT_ID:profile === "production" ? "00000000-0000-4000-8000-000000000000" : previewId,
      EXPO_PUBLIC_GOOGLE_MAPS_API_KEY:"synthetic-test-value", ...overrides}});
}

it("keeps the approved store package and existing QA package/update policy separate", () => {
  const prod = inspect("production");
  expect(prod.status, prod.stderr).toBe(0);
  expect(JSON.parse(prod.stdout)).toEqual({package:"com.nwcargo.app",updates:false});
  const qa = inspect("device-qa");
  expect(qa.status, qa.stderr).toBe(0);
  expect(JSON.parse(qa.stdout)).toEqual({package:"com.nwcargo.app.preview.qa",updates:true});
});
it.each([
  {EXPO_PUBLIC_API_BASE_URL:"https://staging.newworldcargo.com/api/v1/"},
  {EXPO_PUBLIC_PUBLIC_TRACKING_BASE_URL:"https://example.invalid/api/v1"},
  {EXPO_PUBLIC_ADMIN_API_BASE_URL:"http://admin.newworldcargo.com/api/v1"},
  {EXPO_PUBLIC_EXPO_PROJECT_ID:previewId},
  {EXPO_PUBLIC_NWC_DEVICE_TEST:"1"},
  {EXPO_PUBLIC_APP_ENV:"staging"},
])("rejects unsafe production build config %j", overrides => {
  const result = inspect("production", overrides);
  expect(result.status).not.toBe(0);
  expect(result.stderr).toMatch(/Production requires|Device QA requires/);
});
