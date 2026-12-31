// Used before publishing the Customer QA update. Configuration must be
// explicitly reviewed against the backend's real upload destination.
const value = process.env.EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS?.trim();
const entries = value?.split(",").map(item => item.trim()) ?? [];
const valid = entries.length > 0 && entries.every(entry => {
  try {
    const parsed = new URL(entry);
    return /^https:\/\/[^/?#]+\/?$/i.test(entry) &&
      !/[\s\\@%\u0000-\u001f\u007f]/u.test(entry) &&
      parsed.protocol === "https:" && !!parsed.hostname &&
      !parsed.username && !parsed.password && parsed.pathname === "/" &&
      !parsed.search && !parsed.hash && !entry.includes("*");
  } catch { return false; }
});
if (!valid) {
  console.error("Set EXPO_PUBLIC_STAGING_UPLOAD_ORIGINS to the reviewed exact HTTPS origin(s) before publishing the Customer QA update.");
  process.exit(1);
}
console.log("PASS Customer staging upload origin configuration");
