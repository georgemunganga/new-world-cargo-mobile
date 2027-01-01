import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { token, csrf, env } = vi.hoisted(() => ({
  token: vi.fn(async () => "synthetic-portal-bearer"),
  csrf: vi.fn(async () => "synthetic-csrf"),
  env: {
    apiBaseUrl: "https://portal.invalid/api/v1",
    uploadStorageOrigins: "https://storage.invalid",
  },
}));
// Exercise the native credential and storage paths without changing web defaults.
vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("../src/infrastructure/config/env", () => ({ mobileEnv: env }));
vi.mock("../src/infrastructure/core/auth", () => ({
  getSessionToken: token, getSessionCsrfToken: csrf,
}));

import { createApiClient } from "../src/infrastructure/api/client";
import { laravelUploadRepository } from "../src/infrastructure/laravel/laravel-upload-adapter";
import { uploadTransfer, type UploadIntent } from "../src/infrastructure/laravel/upload-policy";

const file = { uri: "file://picked-photo", name: "test.png", type: "image/png", size: 5 };
const fileId = "029bc38a-5072-48b7-99ff-6fb6f34915a9";
const endpoint = "/api/v1/files/" + fileId + "/content";
const portal = "https://portal.invalid" + endpoint;
const signed = "https://storage.invalid/bucket/photo?X-Test-Signature=synthetic-private-signature%2B%3D";
const complete = "https://portal.invalid/api/v1/files/" + fileId + "/complete";
const intentUrl = "https://portal.invalid/api/v1/files/upload-intents";
const good = { fileId, uploadUrl: portal, requiresPortalAuth: true };

type Call = { url: string; options?: RequestInit };
let calls: Call[];
let failAt: "intent" | "upload" | "complete" | undefined;
let failMode: "redirect" | "followed" | "throw" | "http" = "redirect";
let completionId: string;
let intent: UploadIntent;
let mockedNetwork: ReturnType<typeof vi.fn>;
function failed() {
  if (failMode === "throw") throw new Error("provider error " + signed);
  if (failMode === "followed") {
    const response = new Response(null, { status: 200 });
    Object.defineProperty(response, "redirected", { value: true });
    Object.defineProperty(response, "url", { value: "https://untrusted.invalid/target" });
    return response;
  }
  if (failMode === "http") return new Response("provider error " + signed, { status: 502 });
  return new Response(null, { status: 307, headers: { location: "https://untrusted.invalid/target" } });
}
beforeEach(() => {
  calls = [];
  failAt = undefined;
  failMode = "redirect";
  completionId = fileId;
  intent = {...good};
  env.uploadStorageOrigins = "https://storage.invalid";
  token.mockClear();
  csrf.mockClear();
  mockedNetwork = vi.fn(async (url: string, options?: RequestInit) => {
    calls.push({ url, options });
    if (url === file.uri) return new Response(new Blob(["photo"]));
    if (url === intentUrl) return failAt === "intent" ? failed() : Response.json({data: intent});
    if (url === complete) return failAt === "complete" ? failed() : Response.json({
      data: {fileId: completionId, url: "https://portal.invalid/file", contentType: file.type},
    });
    if (options?.method === "PUT") return failAt === "upload" ? failed() : new Response(null, {status: 204});
    throw new Error("Unexpected mocked URL");
  });
  vi.stubGlobal("fetch", mockedNetwork);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const uploads = () => calls.filter(call => call.options?.method === "PUT");
const completed = () => calls.some(call => call.url === complete);
const headers = (call: Call) => new Headers(call.options?.headers);
const upload = () => laravelUploadRepository.uploadProfilePhoto(file);

describe("P0.1 upload destination and credential isolation", () => {
  it.each([true, undefined])("uploads to the matching portal file endpoint (auth=%s)", async requiresPortalAuth => {
    intent = {...good, requiresPortalAuth, headers: {"content-type": file.type, "X-CSRF-Token": "untrusted-echo"}};
    await expect(upload()).resolves.toMatchObject({id: fileId, filename: file.name});
    expect(uploads()).toHaveLength(1);
    const [transfer] = uploads();
    expect(transfer.url).toBe(portal);
    expect(headers(transfer).get("authorization")).toBe("Bearer synthetic-portal-bearer");
    expect(headers(transfer).get("x-csrf-token")).toBe("synthetic-csrf");
    expect(transfer.options?.redirect).toBe("error");
    expect(transfer.options?.body).toBeInstanceOf(Blob);
    expect(completed()).toBe(true);
    expect(JSON.parse(String(calls.find(c => c.url === intentUrl)?.options?.body))).toMatchObject({purpose: "profile-photo", sizeBytes: 5});
    expect(calls.filter(c => c.url.startsWith("https:")).every(c => c.options?.redirect === "error")).toBe(true);
  });
  it.each([endpoint, "files/" + fileId + "/content", "/files/" + fileId + "/content"])("resolves a portal relative URL correctly: %s", async uploadUrl => {
    intent = {...good, uploadUrl};
    await expect(upload()).resolves.toMatchObject({id: fileId});
    expect(uploads()[0].url).toBe(portal);
  });
  it.each([false, undefined])("preserves an approved signed URL without portal credentials (auth=%s)", async requiresPortalAuth => {
    intent = {fileId, uploadUrl: signed, requiresPortalAuth, headers: {"Content-Type": file.type, "x-amz-checksum-sha256": "synthetic-checksum"}};
    await expect(upload()).resolves.toMatchObject({id: fileId});
    const [transfer] = uploads();
    expect(transfer.url).toBe(signed);
    expect(transfer.options?.credentials).toBe("omit");
    expect(transfer.options?.redirect).toBe("error");
    for (const key of ["authorization", "cookie", "x-csrf-token", "x-nwc-mobile-client"]) expect(headers(transfer).has(key)).toBe(false);
    expect(headers(transfer).get("x-amz-checksum-sha256")).toBe("synthetic-checksum");
    expect(token).toHaveBeenCalledTimes(2); // intent and completion only
    expect(csrf).toHaveBeenCalledTimes(2);
  });
  it("accepts Laravel S3 singleton header arrays without overriding Host", async () => {
    intent = {fileId, uploadUrl: signed, requiresPortalAuth: false, headers: {
      Host: ["storage.invalid"], "Content-Type": ["IMAGE/PNG"], "x-amz-checksum-sha256": ["signed-checksum"],
    }};
    await expect(upload()).resolves.toMatchObject({id: fileId});
    const [transfer] = uploads();
    expect(headers(transfer).get("content-type")).toBe("IMAGE/PNG");
    expect(headers(transfer).get("x-amz-checksum-sha256")).toBe("signed-checksum");
    expect(headers(transfer).has("host")).toBe(false);
    expect(headers(transfer).has("authorization")).toBe(false);
  });
  it.each([{value: []}, {value: ["image/png", "application/pdf"]}, {value: [1]}])("rejects invalid signed header arrays", async ({value}) => {
    intent = {fileId, uploadUrl: signed, requiresPortalAuth: false, headers: {"Content-Type": value as string[]}};
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(0);
  });
  it("respects explicit false even for same-origin storage", async () => {
    intent = {fileId, uploadUrl: portal + "?signature=signed", requiresPortalAuth: false};
    await upload();
    expect(headers(uploads()[0]).has("authorization")).toBe(false);
    expect(uploads()[0].options?.credentials).toBe("omit");
  });
  it.each([true, false, undefined])("blocks an unapproved external host before transfer (auth=%s)", async requiresPortalAuth => {
    intent = {fileId, uploadUrl: "https://untrusted.invalid/put?secret=private", requiresPortalAuth};
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(0);
    expect(completed()).toBe(false);
    expect(token).toHaveBeenCalledTimes(1); // portal intent only
  });
  it("never allows portal auth to approved storage", async () => {
    intent = {...good, uploadUrl: signed};
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(0);
    expect(completed()).toBe(false);
  });
  it("defaults to no external storage origins", async () => {
    env.uploadStorageOrigins = "";
    intent = {...good, uploadUrl: signed, requiresPortalAuth: false};
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(0);
  });
  it.each([
    "http://portal.invalid" + endpoint,
    "http://storage.invalid/bucket",
    "https://portal.invalid.untrusted.invalid" + endpoint,
    "https://portal.invalid@untrusted.invalid" + endpoint,
    "https://user:pass@portal.invalid" + endpoint,
    "https://@portal.invalid" + endpoint,
    "https://portal.invalid:444" + endpoint,
    "https://storage.invalid.untrusted.invalid/bucket",
    "https://storage.invalid:444/bucket",
    "https://storage.invalid./bucket",
    "https://portal.invalid\\@untrusted.invalid" + endpoint,
    "//untrusted.invalid/bucket",
    "https:///portal.invalid" + endpoint,
    " https://portal.invalid" + endpoint,
    "https://portal.invalid" + endpoint + "#fragment",
    "javascript:alert(1)",
    "file:///local-document",
  ])("rejects malformed, deceptive or unapproved destinations: %s", async uploadUrl => {
    intent = {fileId, uploadUrl, requiresPortalAuth: false};
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(0);
    expect(completed()).toBe(false);
  });
  it.each([
    "/api/v1/files/wrong-id/content", "/api/v1/account/delete",
    endpoint + "?unexpected=value", endpoint + "?", "/api/v1/extra/../files/" + fileId + "/content",
  ])("blocks portal auth on incorrect file endpoint: %s", async uploadUrl => {
    intent = {...good, uploadUrl};
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(0);
  });
  it.each(["https://*.invalid", "https://storage.invalid/bucket", "http://storage.invalid", "https://storage.invalid?x=y", "https://storage.invalid,"])("rejects malformed configured allowlist: %s", async allowlist => {
    env.uploadStorageOrigins = allowlist;
    intent = {...good, uploadUrl: signed, requiresPortalAuth: false};
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(0);
  });
  it.each(["Authorization", "aUtHoRiZaTiOn", "Cookie", "Proxy-Authorization", "X-CSRF-Token", "X-NWC-Mobile-Client", "Host", "Referer", "X-Forwarded-Host", "Content-Length"])("rejects unsafe storage header %s", async name => {
    intent = {...good, uploadUrl: signed, requiresPortalAuth: false, headers: {[name]: "synthetic-secret"}};
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(0);
  });
  it.each([
    {"Content-Type": "application/pdf"},
    {"Content-Type": "image/png", "content-type": "image/png"},
    {"x-amz-checksum-sha256": "safe\r\nAuthorization: synthetic"},
    {"Authorization": "secret"},
  ])("rejects ambiguous or dangerous server headers", async headerValues => {
    intent = {...good, headers: headerValues as unknown as Record<string, string>};
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(0);
  });
  it("rejects malformed auth flags and missing file IDs", () => {
    expect(() => uploadTransfer({...good, requiresPortalAuth: "false" as unknown as boolean}, file.type, env.apiBaseUrl, env.uploadStorageOrigins)).toThrow("verified");
    expect(() => uploadTransfer({...good, fileId: "../wrong"}, file.type, env.apiBaseUrl, env.uploadStorageOrigins)).toThrow("verified");
  });
  it("does not request a remote selected file URL", async () => {
    await expect(laravelUploadRepository.uploadProfilePhoto({...file, uri: "https://untrusted.invalid/photo"})).rejects.toThrow("securely");
    expect(calls).toHaveLength(0);
  });
  it("rejects mismatched completion identity", async () => {
    completionId = "other";
    await expect(upload()).rejects.toThrow("securely");
    expect(uploads()).toHaveLength(1);
  });
  it.each(["shipment-evidence", "support-attachment"] as const)("preserves the %s workflow", async purpose => {
    await expect(laravelUploadRepository.uploadFile(file, purpose)).resolves.toMatchObject({id: fileId});
    expect(JSON.parse(String(calls.find(c => c.url === intentUrl)?.options?.body))).toMatchObject({purpose});
  });
});

describe("redirect and error handling", () => {
  it.each([
    ["intent", true], ["upload", true], ["upload", false], ["complete", true],
  ] as const)("rejects a redirect at %s (portal=%s) without following it", async (stage, portalAuth) => {
    if (!portalAuth) intent = {...good, uploadUrl: signed, requiresPortalAuth: false};
    failAt = stage;
    await expect(upload()).rejects.toThrow("securely");
    expect(calls.some(c => c.url.includes("untrusted.invalid"))).toBe(false);
    expect(calls.filter(c => c.url.startsWith("https:")).every(c => c.options?.redirect === "error")).toBe(true);
    if (stage !== "complete") expect(completed()).toBe(false);
  });
  it.each(["followed", "throw", "http"] as const)("handles failed storage transfer (%s) without leaking signature or completing", async failure => {
    intent = {...good, uploadUrl: signed, requiresPortalAuth: false};
    failAt = "upload"; failMode = failure;
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(upload()).rejects.toThrow("File upload could not be completed securely. Please try again.");
    expect(completed()).toBe(false);
    expect(JSON.stringify([...log.mock.calls, ...warn.mock.calls])).not.toContain("synthetic-private-signature");
  });
});

describe("shared API origin safety", () => {
  it.each([true, false])("rejects foreign absolute URLs before obtaining any credentials (auth=%s)", async auth => {
    const api = createApiClient();
    await expect(api.put("https://untrusted.invalid/put", new Blob(["photo"]), {auth})).rejects.toMatchObject({code: "BAD_REQUEST"});
    expect(token).not.toHaveBeenCalled();
    expect(csrf).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });
  it("rejects same-host HTTP downgrade and protocol-relative URL", async () => {
    const api = createApiClient();
    for (const url of ["http://portal.invalid/api/v1/session", "//untrusted.invalid"]) {
      await expect(api.get(url)).rejects.toMatchObject({code: "BAD_REQUEST"});
    }
    expect(calls).toHaveLength(0);
  });
  it("does not inherit default portal credentials at an alternate configured public base", async () => {
    await createApiClient({baseUrl: "https://public.invalid"}).put("/lookup", new Blob(["test"]));
    expect(headers(uploads()[0]).has("authorization")).toBe(false);
    expect(headers(uploads()[0]).has("x-csrf-token")).toBe(false);
    expect(uploads()[0].options?.credentials).toBe("omit");
    expect(token).not.toHaveBeenCalled();
    expect(csrf).not.toHaveBeenCalled();
  });
  it("omits URL queries and raw error messages from debug logs", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("signed URL " + signed, {status: 502})));
    await expect(createApiClient().get("/api/v1/test?secret=synthetic-api-query")).rejects.toBeDefined();
    const logged = JSON.stringify([...log.mock.calls, ...warn.mock.calls]);
    expect(logged).not.toContain("synthetic-api-query");
    expect(logged).not.toContain("synthetic-private-signature");
  });
});
