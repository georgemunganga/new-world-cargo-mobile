import { describe, expect, it, vi } from "vitest";
import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";

import { cameraService } from "../src/infrastructure/device/camera-service";
import { fileService, safeDownloadFilename } from "../src/infrastructure/device/file-service";
import { locationService,readPhonePosition } from "../src/infrastructure/device/location-service";
import { mapService } from "../src/infrastructure/device/map-service";
import { nativeSuccess, nativeUnavailable } from "../src/infrastructure/device/native-service-result";
import { shareService } from "../src/infrastructure/device/share-service";

describe("mobile native-service adapter contracts", () => {
  it("lets Android users select an image without broad library permission", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(Platform, "OS")!;
    Object.defineProperty(Platform, "OS", { ...descriptor, value: "android" });
    vi.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockClear();
    vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: "content://picker/selected-photo", fileName: "parcel.jpg", mimeType: "image/jpeg", width: 100, height: 100 }],
    });
    try {
      await expect(fileService.pickImage()).resolves.toMatchObject({
        ok: true, value: { uri: "content://picker/selected-photo", name: "parcel.jpg", type: "image/jpeg" },
      });
      expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(Platform, "OS", descriptor);
    }
  });
  it("returns structured unavailable results for device features not installed in the browser-safe build", async () => {
    await expect(cameraService.capturePhoto()).resolves.toMatchObject({ ok: false, reason: "browser-preview" });
    await expect(cameraService.pickImage()).resolves.toMatchObject({ ok: false, reason: "browser-preview" });
    await expect(fileService.pickDocument()).resolves.toMatchObject({ ok: false, reason: "browser-preview" });
    await expect(locationService.getCurrentLocation()).resolves.toMatchObject({ ok: false, reason: "browser-preview" });
  });

  it("keeps success and unavailable result helpers predictable", () => {
    expect(nativeSuccess({ id: "scan-1" })).toEqual({ ok: true, value: { id: "scan-1" } });
    expect(nativeUnavailable("browser-preview", "Not available here.")).toEqual({ ok: false, reason: "browser-preview", message: "Not available here." });
  });

  it("sanitizes filenames before browser-safe saving", () => {
    expect(safeDownloadFilename(" Receipt INV/1001 ?.html ")).toBe("Receipt-INV-1001-.html");
    expect(safeDownloadFilename("   ")).toBe("new-world-cargo-document.txt");
  });

  it("uses a mock map provider until a native map provider is connected", async () => {
    await expect(mapService.previewRoute(
      { label: "Lusaka", latitude: -15.3875, longitude: 28.3228 },
      { label: "Kitwe", latitude: -12.8024, longitude: 28.2132 },
    )).resolves.toMatchObject({ ok: true, value: { provider: "mock", service: "local", distanceLabel: "Local distance pending map provider" } });
  });

  it("returns a customer-safe unavailable result when native sharing is unavailable", async () => {
    await expect(shareService.shareDocument({ title: "Tracking", filename: "tracking.txt", text: "NWC-1" })).resolves.toMatchObject({ ok: false, reason: "browser-preview" });
  });
});

it("uses a live fix first and falls back only on location failure",async()=>{
 let reads=0;
 const fallback=async()=>{reads++;return "recent"};
 expect(await readPhonePosition(async()=>"live",fallback)).toBe("live");
 expect(reads).toBe(0);
 expect(await readPhonePosition(async()=>{throw Error("unavailable")},fallback)).toBe("recent");
 expect(await readPhonePosition(async()=>{throw Error("unavailable")},async()=>null)).toBeNull();
});
