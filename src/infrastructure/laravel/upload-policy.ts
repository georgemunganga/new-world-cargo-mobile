import { httpsUrl, resolveApiUrl } from "@/src/infrastructure/api/url-policy";

export type UploadIntent = {
  fileId: string;
  uploadUrl: string;
  headers?: Record<string, string | string[]>;
  requiresPortalAuth?: boolean;
};

const blocked = () => new Error("The upload destination could not be verified. Please try again.");
const storageHeader = /^(?:content-type|content-md5|content-disposition|content-encoding|cache-control|x-amz-[a-z0-9-]+|x-goog-[a-z0-9-]+|x-ms-[a-z0-9-]+)$/i;

// Only deployment configuration supplies extra origins. Intents cannot add
// to this allowlist. An invalid configured entry fails closed for storage.
function approvedOrigins(value: string | undefined): Set<string> {
  const origins = new Set<string>();
  if (!value?.trim()) return origins;
  for (const entry of value.split(",").map(item => item.trim())) {
    const url = httpsUrl(entry);
    if (!/^https:\/\/[^/?#]+\/?$/i.test(entry) || url.pathname !== "/" || url.search || entry.includes("*")) throw blocked();
    origins.add(url.origin);
  }
  return origins;
}

export function uploadTransfer(
  intent: UploadIntent,
  fileType: string,
  apiBase: string,
  storageOrigins: string | undefined,
) {
  try {
    if (
      !intent || typeof intent.fileId !== "string" ||
      !/^[a-z0-9-]{1,100}$/i.test(intent.fileId) ||
      typeof intent.uploadUrl !== "string" || !intent.uploadUrl ||
      (intent.requiresPortalAuth !== undefined && typeof intent.requiresPortalAuth !== "boolean") ||
      typeof fileType !== "string" || !fileType || /[\r\n]/.test(fileType)
    ) throw blocked();
    const portal = httpsUrl(apiBase);
    const path = `/api/v1/files/${encodeURIComponent(intent.fileId)}/content`;
    const expected = new URL(resolveApiUrl(apiBase, path));
    const url = /^https?:\/\//i.test(intent.uploadUrl)
      ? intent.uploadUrl
      : resolveApiUrl(apiBase, intent.uploadUrl);
    const target = httpsUrl(url);
    const sameOrigin = target.origin === portal.origin;
    // Legacy intents omitted the flag. Infer portal auth only for the actual
    // portal endpoint; a storage URL never inherits bearer credentials.
    const usePortalAuth = intent.requiresPortalAuth === true ||
      (intent.requiresPortalAuth === undefined && sameOrigin);
    if (usePortalAuth) {
      const rawPath = url.replace(/^https:\/\/[^/?#]+/i, "");
      if (!sameOrigin || target.pathname !== expected.pathname || rawPath !== expected.pathname) throw blocked();
    } else if (!sameOrigin && !approvedOrigins(storageOrigins).has(target.origin)) {
      throw blocked();
    }
    const headers: Record<string, string> = { "Content-Type": fileType };
    const seen = new Set<string>();
    if (intent.headers !== undefined &&
      (!intent.headers || typeof intent.headers !== "object" || Array.isArray(intent.headers))) throw blocked();
    for (const [name, raw] of Object.entries(intent.headers ?? {})) {
      // Laravel's S3 adapter serializes PSR-7 header values as arrays.
      const value = Array.isArray(raw) && raw.length === 1 ? raw[0] : raw;
      const key = name.toLowerCase();
      if (seen.has(key) || typeof value !== "string" || /[\r\n\u0000]/.test(value))
        throw blocked();
      seen.add(key);
      if (key === "content-type") {
        if (value.toLowerCase() !== fileType.toLowerCase()) throw blocked();
        if (!usePortalAuth) headers["Content-Type"] = value; // preserve signed value
        continue; // do not create duplicate casing of Content-Type
      }
      // Laravel echoes this header for its own upload endpoint. The client
      // obtains the actual session CSRF token itself, not from the intent.
      if (usePortalAuth && key === "x-csrf-token") continue;
      // A signed Host header must equal the validated URL authority. Let the
      // transport set Host itself instead of accepting a caller override.
      if (!usePortalAuth && key === "host") {
        if (value.toLowerCase() !== target.host.toLowerCase()) throw blocked();
        continue;
      }
      if (usePortalAuth || !storageHeader.test(key)) throw blocked();
      headers[name] = value;
    }
    return { fileId: intent.fileId, url, usePortalAuth, headers };
  } catch {
    // Never include an untrusted URL, signed query or response header in errors.
    throw blocked();
  }
}
