import { describe, expect, it, vi } from "vitest";

const { nativeFetch } = vi.hoisted(() => ({nativeFetch: vi.fn(async (_url: string, _options: RequestInit) => new Response(null, {status: 204}))}));
vi.mock("expo/fetch", () => ({fetch: nativeFetch}));
import { networkFetch } from "../src/infrastructure/api/network-fetch.native";

describe("P0.1 Expo native upload transport", () => {
  it("forwards redirect error and cookie omission; preserves signed MIME and file bytes", async () => {
    const controller = new AbortController();
    const url = "https://storage.invalid/photo?signature=synthetic";
    await networkFetch(url, {
      method: "PUT", body: new Blob(["test"], {type: "application/octet-stream"}),
      headers: {"Content-Type": "image/png"}, redirect: "error", credentials: "omit", signal: controller.signal,
    });
    const [destination, options] = nativeFetch.mock.calls[0];
    expect(destination).toBe(url);
    expect(options.redirect).toBe("error");
    expect(options.credentials).toBe("omit");
    expect(options.signal).toBe(controller.signal);
    expect(new Headers(options.headers).get("content-type")).toBe("image/png");
    expect(new TextDecoder().decode(options.body as ArrayBuffer)).toBe("test");
  });
  it("preserves regular JSON request bodies", async () => {
    await networkFetch("https://portal.invalid/api/v1/files/upload-intents", {
      method: "POST", body: '{"purpose":"profile-photo"}', headers: {"Content-Type": "application/json"},
      credentials: "include", redirect: "error",
    });
    expect(nativeFetch.mock.calls[1][1]).toMatchObject({body: '{"purpose":"profile-photo"}', credentials: "include", redirect: "error"});
  });
});
