// A network destination is trusted by exact HTTPS origin, not hostname suffix.
export function httpsUrl(value: string): URL {
  if (
    typeof value !== "string" ||
    !/^https:\/\/(?:[a-z0-9]|\[)/i.test(value) ||
    /[\s\\#\u0000-\u001f\u007f]/u.test(value)
  ) throw new Error("A secure network address is required.");
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password)
    throw new Error("A secure network address is required.");
  // Reject userinfo and encoded authority characters rather than normalize them away.
  if (/[@%]/.test(value.slice(8).split(/[/?]/, 1)[0]))
    throw new Error("A secure network address is required.");
  return parsed;
}

export function resolveApiUrl(baseUrl: string, endpoint: string): string {
  const base = httpsUrl(baseUrl);
  if (base.search) throw new Error("Invalid API configuration.");
  let target: string;
  if (/^https?:\/\//i.test(endpoint)) {
    target = endpoint;
  } else {
    if (
      typeof endpoint !== "string" || endpoint.startsWith("//") ||
      /^[a-z][a-z0-9+.-]*:/i.test(endpoint) ||
      /[\s\\#\u0000-\u001f\u007f]/u.test(endpoint)
    ) throw new Error("Invalid API address.");
    const cleanBase = baseUrl.replace(/\/+$/, "");
    const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    target = /\/api\/v\d+$/i.test(cleanBase) && /^\/api\/v\d+(?:\/|$)/i.test(cleanEndpoint)
      ? `${cleanBase}${cleanEndpoint.replace(/^\/api\/v\d+/i, "") || "/"}`
      : `${cleanBase}${cleanEndpoint}`;
  }
  if (httpsUrl(target).origin !== base.origin)
    throw new Error("Unapproved API address.");
  return target;
}
