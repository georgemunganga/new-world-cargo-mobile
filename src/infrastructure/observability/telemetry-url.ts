/** API bases may already contain the version prefix. */
export function telemetryEndpoint(baseUrl: string) {
  const base = baseUrl.replace(/\/+$/, "");
  return `${/\/api\/v\d+$/.test(base) ? base : `${base}/api/v1`}/telemetry/events`;
}
