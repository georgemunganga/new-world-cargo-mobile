import fs from "node:fs";
import path from "node:path";

// Use the app signing certificate from Play Console > App integrity, not the upload key.
const fingerprints = process.argv.slice(2).map((value) => value.toUpperCase());
if (!fingerprints.length || fingerprints.some((value) => !/^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(value))) {
  throw new Error("Usage: node scripts/generate-assetlinks.mjs <Play app signing SHA-256 fingerprint> [additional fingerprint]");
}
const packageName = process.env.EXPO_PUBLIC_APP_ID || "com.nwcargo.app";
if (!/^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+$/.test(packageName)) {
  throw new Error("EXPO_PUBLIC_APP_ID must match the Android package in the published app.");
}
const output = path.resolve("release-artifacts/app-links/.well-known/assetlinks.json");
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, JSON.stringify([{
  relation: ["delegate_permission/common.handle_all_urls"],
  target: {
    namespace: "android_app",
    package_name: packageName,
    sha256_cert_fingerprints: [...new Set(fingerprints)],
  },
}], null, 2) + "\n");
console.log(`Generated ${output}`);
