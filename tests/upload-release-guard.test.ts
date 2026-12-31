import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("P0.1 Customer QA publication gate", () => {
  const check = (value: string) => spawnSync(process.execPath, ["scripts/check-upload-origins.cjs"], {
    encoding: "utf8", env: {...process.env, EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS: value},
  });
  it.each(["https://storage.invalid", "https://staging.newworldcargo.com", "https://storage.invalid, https://other.invalid:443"])("permits explicitly reviewed exact origins", value => {
    expect(check(value).status).toBe(0);
  });
  it.each(["", "https://*.invalid", "http://storage.invalid", "https://storage.invalid/bucket", "https://user:pass@storage.invalid", "https://storage.invalid?signature=private", "https://storage.invalid,"])("rejects missing or malformed upload release configuration", value => {
    const result = check(value);
    expect(result.status).toBe(1);
    expect(result.stderr).not.toContain("signature=private");
  });
});
