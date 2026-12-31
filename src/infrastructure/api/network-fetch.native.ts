import { fetch as expoFetch } from "expo/fetch";

function blobBytes(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") return blob.arrayBuffer();
  // Older React Native Blob implementations expose bytes through FileReader.
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) resolve(reader.result);
      else reject(new Error("The selected file could not be read."));
    };
    reader.onerror = () => reject(new Error("The selected file could not be read."));
    reader.readAsArrayBuffer(blob);
  });
}

// Legacy React Native fetch may ignore redirect policy. Expo SDK 54's
// explicit transport disables redirect following on both native platforms.
export async function networkFetch(url: string, options: RequestInit): Promise<Response> {
  let body = options.body ?? undefined;
  // Expo's Blob serialization replaces Content-Type with blob.type. Preserve
  // explicit (possibly signed) MIME headers by sending the exact bytes.
  if (typeof Blob !== "undefined" && body instanceof Blob && new Headers(options.headers).has("Content-Type")) {
    body = await blobBytes(body);
  }
  return expoFetch(url, {
    method: options.method,
    headers: options.headers,
    body,
    credentials: options.credentials,
    signal: options.signal ?? undefined,
    redirect: options.redirect,
  });
}
