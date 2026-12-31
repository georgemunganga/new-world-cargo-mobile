// Web and Node use the standards-compliant browser/test transport.
// Metro selects network-fetch.native.ts for Android and iOS.
export function networkFetch(url: string, options: RequestInit): Promise<Response> {
  return fetch(url, options);
}
