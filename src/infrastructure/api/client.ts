import { fromByteArray } from "base64-js";
import { mobileEnv } from "@/src/infrastructure/config/env";
import { getSessionCsrfToken, getSessionToken } from "@/src/infrastructure/core/auth";
import { Platform } from "react-native";
import { MobileApiError, apiCodeFromServer, apiCodeFromStatus, type FieldErrors } from "./errors";
import { notifySessionExpired } from "./session-events";
import { httpsUrl, resolveApiUrl } from "./url-policy";
import { strictFetch } from "./strict-fetch";

export type ApiClientOptions = {
  baseUrl?: string;
  timeoutMs?: number;
  getAuthToken?: () => Promise<string | null>;
  getCsrfToken?: () => Promise<string | null>;
  mobileClient?: boolean;
};

export type ApiRequestOptions = RequestInit & {
  auth?: boolean;
  profileImage?: boolean;
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 15000;
const CSRF_COOKIE_NAME = "nwc_csrf";
const CSRF_HEADER_NAME = "X-CSRF-Token";
const DEBUG_API = process.env.NODE_ENV !== "production" && process.env.EXPO_PUBLIC_DEBUG_API !== "0";

function readCookie(name: string) {
  if (typeof document === "undefined") return "";
  const cookies = document.cookie ? document.cookie.split(";") : [];
  const prefix = `${name}=`;
  const match = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(prefix));
  return match ? decodeURIComponent(match.slice(prefix.length)) : "";
}

function isUnsafeMethod(method?: string) {
  const value = (method ?? "GET").toUpperCase();
  return value !== "GET" && value !== "HEAD" && value !== "OPTIONS";
}

function isRawRequestBody(body: unknown): body is BodyInit {
  return (typeof FormData !== "undefined" && body instanceof FormData)
    || (typeof Blob !== "undefined" && body instanceof Blob)
    || (typeof ArrayBuffer !== "undefined" && body instanceof ArrayBuffer);
}

function serializeRequestBody(body: unknown): BodyInit {
  return isRawRequestBody(body) ? body : JSON.stringify(body ?? {});
}

function logApiActivity(
  event: "request" | "response" | "error",
  details: {
    method: string;
    url: string;
    auth: boolean;
    hasBearer?: boolean;
    hasCsrf?: boolean;
    status?: number;
    durationMs?: number;
    code?: string;
    requestId?: string;
    message?: string;
  },
) {
  if (!DEBUG_API || details.url.includes("/mobile/customer/conversations")) return;
  const prefix = event === "request" ? "→" : event === "response" ? "←" : "×";
  const summary = [
    `[NWC API] ${prefix}`,
    details.method,
    // Queries can contain signed URLs, tracking tokens or other secrets.
    new URL(details.url).origin + new URL(details.url).pathname,
    details.status ? `status=${details.status}` : "",
    `auth=${details.auth ? "yes" : "no"}`,
    details.hasBearer === undefined ? "" : `bearer=${details.hasBearer ? "yes" : "no"}`,
    details.hasCsrf === undefined ? "" : `csrf=${details.hasCsrf ? "yes" : "no"}`,
    details.code ? `code=${details.code}` : "",
    details.requestId && /^[a-z0-9._:-]{1,128}$/i.test(details.requestId) ? `requestId=${details.requestId}` : "",
    details.durationMs === undefined ? "" : `${details.durationMs}ms`,
  ].filter(Boolean).join(" ");
  if (event === "error") console.warn(summary);
  else console.log(summary);
}

async function parseErrorResponse(response: Response) {
  const requestId = response.headers.get("x-request-id") ?? response.headers.get("x-correlation-id") ?? undefined;
  const text = await response.text();
  if (!text) return { message: response.statusText, requestId };

  try {
    const json = JSON.parse(text) as {
      message?: string;
      error?: string | { message?: string; code?: string; fieldErrors?: FieldErrors; retryable?: boolean };
      errors?: FieldErrors;
      requestId?: string;
    };
    const nested = typeof json.error === "object" ? json.error : undefined;
    return {
      message: nested?.message ?? json.message ?? (typeof json.error === "string" ? json.error : response.statusText),
      code: nested?.code,
      fieldErrors: nested?.fieldErrors ?? json.errors,
      requestId: nested ? json.requestId ?? requestId : json.requestId ?? requestId,
      retryable: nested?.retryable,
    };
  } catch {
    return { message: text, requestId };
  }
}

export function createApiClient(options: ApiClientOptions = {}) {
  const baseUrl = options.baseUrl ?? mobileEnv.apiBaseUrl;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const getAuthTokenValue = options.getAuthToken ?? getSessionToken;
  const getCsrfTokenValue = options.getCsrfToken ?? getSessionCsrfToken;
  const mobileClient = options.mobileClient ?? Platform.OS !== "web";

  async function request<T>(endpoint: string, requestOptions: ApiRequestOptions = {}): Promise<T> {
    // Validate before reading credentials, starting timers or performing I/O.
    let url: string;
    try { url = resolveApiUrl(baseUrl, endpoint); }
    catch { throw new MobileApiError("BAD_REQUEST", "The network address could not be verified."); }
    const method = (requestOptions.method ?? "GET").toUpperCase();
    const requiresAuth = requestOptions.auth !== false;
    // A custom public API base must not inherit the singleton portal session.
    const isPortal = httpsUrl(url).origin === httpsUrl(mobileEnv.apiBaseUrl).origin;
    const startedAt = Date.now();
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(mobileClient ? { "X-NWC-Mobile-Client": "1" } : {}),
      ...(!isRawRequestBody(requestOptions.body) ? { "Content-Type": "application/json" } : {}),
      ...((requestOptions.headers as Record<string, string>) || {}),
    };

    if (requiresAuth && (isPortal || options.getAuthToken)) {
      const token = await getAuthTokenValue();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    if ((isPortal || options.getCsrfToken) && isUnsafeMethod(requestOptions.method) && !headers[CSRF_HEADER_NAME]) {
      const csrf = mobileClient ? await getCsrfTokenValue() : readCookie(CSRF_COOKIE_NAME);
      if (csrf) headers[CSRF_HEADER_NAME] = csrf;
    }

    logApiActivity("request", {
      method,
      url,
      auth: requiresAuth,
      hasBearer: !!headers.Authorization,
      hasCsrf: !!headers[CSRF_HEADER_NAME],
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), requestOptions.timeoutMs ?? timeoutMs);
    try {
      const response = await strictFetch(url, {
        ...requestOptions,
        headers,
        credentials: isPortal ? requestOptions.credentials ?? "include" : "omit",
        signal: requestOptions.signal ?? controller.signal,
      });
      const durationMs = Date.now() - startedAt;

      if (!response.ok) {
        // An Nginx challenge means this network cannot reach Laravel. Keep the device grant.
        if (response.status === 401 && /^Basic\b/i.test(response.headers.get("www-authenticate") ?? "")) {
          throw new MobileApiError("DEPENDENCY_UNAVAILABLE", "Use the approved test network and try again.", { retryable: true });
        }
        const details = await parseErrorResponse(response);
        const error = new MobileApiError(apiCodeFromServer(details.code) ?? apiCodeFromStatus(response.status), details.message || "Request failed.", {
          status: response.status,
          ...(response.status === 429 ? { retryAfter: Number(response.headers.get("retry-after")) || 60 } : {}),
          fieldErrors: details.fieldErrors,
          requestId: details.requestId,
          retryable: details.retryable,
        });
        logApiActivity("error", {
          method,
          url,
          auth: requiresAuth,
          status: response.status,
          durationMs,
          code: error.code,
          requestId: details.requestId,
          message: error.message,
        });
        if (error.code === "UNAUTHENTICATED" && requestOptions.auth !== false) {
          // Ignore late failures for a previous account or a request sent before sign-in.
          if (headers.Authorization && headers.Authorization === `Bearer ${await getAuthTokenValue()}`) {
            notifySessionExpired(error);
          }
        }
        throw error;
      }

      logApiActivity("response", {
        method,
        url,
        auth: requiresAuth,
        status: response.status,
        durationMs,
        requestId: response.headers.get("x-request-id") ?? response.headers.get("x-correlation-id") ?? undefined,
      });
      if (response.status === 204) return undefined as T;
      const contentType = response.headers.get("content-type") ?? "";
      if (requestOptions.profileImage) {
        const mime = contentType.split(";")[0].trim().toLowerCase();
        if (!["image/jpeg","image/png","image/webp"].includes(mime) ||
            Number(response.headers.get("content-length")) > 5242880)
          throw new Error("Invalid profile image.");
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (!bytes.length || bytes.length > 5242880) throw new Error("Invalid profile image size.");
        return ("data:" + mime + ";base64," + fromByteArray(bytes)) as T;
      }
      if (contentType.includes("application/json")) return (await response.json()) as T;
      return (await response.text()) as T;
    } catch (error) {
      if (error instanceof MobileApiError) throw error;
      if (controller.signal.aborted || (error && typeof error === "object" && "name" in error && error.name === "AbortError")) {
        logApiActivity("error", { method, url, auth: requiresAuth, durationMs: Date.now() - startedAt, code: "TIMEOUT", message: "Request timed out." });
        throw new MobileApiError("TIMEOUT", "The request took too long. Please try again.", { retryable: true });
      }
      logApiActivity("error", { method, url, auth: requiresAuth, durationMs: Date.now() - startedAt, code: "NETWORK_UNAVAILABLE", message: error instanceof Error ? error.message : "Network request failed." });
      throw new MobileApiError("NETWORK_UNAVAILABLE", "We could not reach Newworld Cargo. Check your connection and try again.", { retryable: true });
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    get: <T>(endpoint: string, options?: ApiRequestOptions) => request<T>(endpoint, { ...options, method: "GET" }),
    post: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) => request<T>(endpoint, { ...options, method: "POST", body: serializeRequestBody(body) }),
    put: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) => request<T>(endpoint, { ...options, method: "PUT", body: serializeRequestBody(body) }),
    patch: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) => request<T>(endpoint, { ...options, method: "PATCH", body: serializeRequestBody(body) }),
    delete: <T>(endpoint: string, options?: ApiRequestOptions) => request<T>(endpoint, { ...options, method: "DELETE" }),
  };
}

export const apiClient = createApiClient();
