import { connectionStatus } from "./connection-status";
import { networkFetch } from "./network-fetch";

// The transport must reject redirects before following them.
export async function strictFetch(url: string, options: RequestInit): Promise<Response> {
  const response = await connectionStatus.monitor(
    networkFetch(url, { ...options, redirect: "error" }),
    typeof Blob !== "undefined" && options.body instanceof Blob ? "upload" : "request",
  );
  // Defence in depth; a transport that follows redirects is not acceptable.
  if (response.redirected || (response.status >= 300 && response.status < 400))
    throw new Error("Redirected network requests are not allowed.");
  if (response.url && new URL(response.url).href !== new URL(url).href)
    throw new Error("Unexpected network response address.");
  return response;
}
