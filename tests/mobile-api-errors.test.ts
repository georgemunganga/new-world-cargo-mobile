import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../lib/api/client";
import { MobileApiError, apiCodeFromServer, apiCodeFromStatus, customerSafeMessageFor } from "../lib/api/errors";
import { addSessionExpiredListener } from "../lib/api/session-events";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("mobile API errors", () => {
  it("handles network failures when the native runtime has no DOMException", async () => {
    vi.stubGlobal("DOMException", undefined);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Network request failed")));
    await expect(createApiClient().get("/healthz", { auth: false })).rejects.toMatchObject({
      code: "NETWORK_UNAVAILABLE",
    });
  });

  it("recognizes native AbortError objects without DOMException", async () => {
    vi.stubGlobal("DOMException", undefined);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Object.assign(new Error("Aborted"), { name: "AbortError" })));
    await expect(createApiClient().get("/healthz", { auth: false })).rejects.toMatchObject({
      code: "TIMEOUT",
    });
  });

  it("maps Laravel-style HTTP statuses into mobile error codes", () => {
    expect(apiCodeFromStatus(401)).toBe("UNAUTHENTICATED");
    expect(apiCodeFromStatus(403)).toBe("FORBIDDEN");
    expect(apiCodeFromStatus(422)).toBe("VALIDATION_FAILED");
    expect(apiCodeFromStatus(500)).toBe("SERVER_ERROR");
  });

  it("preserves Laravel portal API error codes that carry product meaning", () => {
    expect(apiCodeFromServer("CONTACT_UNVERIFIED")).toBe("CONTACT_UNVERIFIED");
    expect(apiCodeFromServer("CURRENT_PASSWORD_INVALID")).toBe("CURRENT_PASSWORD_INVALID");
    expect(apiCodeFromServer("PRICING_NOT_CONFIGURED")).toBe("PRICING_NOT_CONFIGURED");
    expect(apiCodeFromServer("SOMETHING_NEW")).toBeNull();
  });

  it("keeps customer-safe messages available for UI states", () => {
    expect(customerSafeMessageFor(new MobileApiError("NETWORK_UNAVAILABLE", "Check your connection."))).toBe("Check your connection.");
    expect(customerSafeMessageFor("unknown")).toBe("Something went wrong. Please try again.");
  });

  it("notifies the auth store when an authenticated request has expired", async () => {
    const expired = vi.fn();
    const remove = addSessionExpiredListener(expired);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "Please sign in again." } }), { status: 401, headers: { "content-type": "application/json" } })));

    await expect(createApiClient({ baseUrl: "https://api.example.test", getAuthToken: async () => "token" }).get("/api/v1/shipments")).rejects.toMatchObject({ code: "UNAUTHENTICATED" });

    expect(expired).toHaveBeenCalledTimes(1);
    remove();
  });

  it("does not notify session expiry for public auth-free requests", async () => {
    const expired = vi.fn();
    const remove = addSessionExpiredListener(expired);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "Not signed in." } }), { status: 401, headers: { "content-type": "application/json" } })));

    await expect(createApiClient({ baseUrl: "https://api.example.test" }).get("/api/v1/session", { auth: false })).rejects.toMatchObject({ code: "UNAUTHENTICATED" });

    expect(expired).not.toHaveBeenCalled();
    remove();
  });

  it("sends native bearer and CSRF credentials on write requests", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: { ok: true } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await createApiClient({
      baseUrl: "https://api.example.test",
      mobileClient: true,
      getAuthToken: async () => "mobile-token",
      getCsrfToken: async () => "mobile-csrf",
    }).patch("/api/v1/profile", { firstName: "George" });

    expect(fetchMock).toHaveBeenCalledWith("https://api.example.test/api/v1/profile", expect.objectContaining({
      headers: expect.objectContaining({
        Authorization: "Bearer mobile-token",
        "X-CSRF-Token": "mobile-csrf",
        "X-NWC-Mobile-Client": "1",
      }),
    }));
  });

  it("sends JSON content type for serialized auth-free login requests", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: { ok: true } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await createApiClient({ baseUrl: "https://api.example.test", mobileClient: true })
      .post("/api/v1/auth/login", { identifier: "customer@example.com", password: "wrong" }, { auth: false });

    expect(fetchMock).toHaveBeenCalledWith("https://api.example.test/api/v1/auth/login", expect.objectContaining({
      body: JSON.stringify({ identifier: "customer@example.com", password: "wrong" }),
      headers: expect.objectContaining({
        "Content-Type": "application/json",
        "X-NWC-Mobile-Client": "1",
      }),
    }));
  });

  it("does not duplicate the API version when the base URL already includes it", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: { ok: true } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await createApiClient({ baseUrl: "https://api.newworldcargo.com/api/v1/" }).get("/api/v1/shipments");

    expect(fetchMock).toHaveBeenCalledWith("https://api.newworldcargo.com/api/v1/shipments", expect.any(Object));
  });

  it("preserves binary upload bodies while adding native credentials", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const body = new Blob(["photo"], { type: "image/jpeg" });

    await createApiClient({
      baseUrl: "https://api.example.test",
      mobileClient: true,
      getAuthToken: async () => "mobile-token",
      getCsrfToken: async () => "mobile-csrf",
    }).put("/api/v1/files/file-id/content", body, { headers: { "Content-Type": "image/jpeg" } });

    expect(fetchMock).toHaveBeenCalledWith("https://api.example.test/api/v1/files/file-id/content", expect.objectContaining({ body }));
  });

  it("logs only safe route categories and error metadata, never sensitive request or server text", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const sensitiveValues = [
      "customer@example.com",
      "+1 (415) 555-0132",
      "742 Evergreen Terrace",
      "query-secret-123",
      "path-secret-456",
      "bearer-secret-789",
      "csrf-secret-012",
      "body-secret-345",
      "server-secret-678",
      "request-id-secret-901",
    ];
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      error: {
        code: "SERVER_ERROR",
        message: "Internal error for customer@example.com at 742 Evergreen Terrace; call +1 (415) 555-0132. server-secret-678",
      },
      requestId: "request-id-secret-901",
    }), {
      status: 500,
      headers: { "content-type": "application/json", "x-request-id": "request-id-secret-901" },
    })));

    await expect(createApiClient({
      baseUrl: "https://api.example.test",
      mobileClient: true,
      getAuthToken: async () => "bearer-secret-789",
      getCsrfToken: async () => "csrf-secret-012",
    }).post("/api/v1/shipments/path-secret-456?email=customer%40example.com&token=query-secret-123", {
      email: "customer@example.com",
      address: "742 Evergreen Terrace",
      password: "body-secret-345",
    }, {
      headers: { Authorization: "Bearer bearer-secret-789", "X-CSRF-Token": "csrf-secret-012" },
    })).rejects.toMatchObject({ code: "SERVER_ERROR" });

    const messages = [...log.mock.calls, ...warn.mock.calls].flat().join(" ");
    for (const sensitiveValue of sensitiveValues) expect(messages).not.toContain(sensitiveValue);
    expect(log).toHaveBeenCalledWith("[NWC API] → POST /api/v1/shipments/:param");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("[NWC API] × POST /api/v1/shipments/:param status=500 code=SERVER_ERROR"));
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
