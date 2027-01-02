import { Platform } from "react-native";
import {
  nativeSuccess,
  nativeUnavailable,
  type NativeServiceResult,
} from "./native-service-result";
import { fileService } from "./file-service";

export type PickedImage = { uri: string; name: string; type: string };

export const cameraService = {
  async profilePhoto(
    source: "camera" | "library",
  ): Promise<NativeServiceResult<PickedImage>> {
    if (Platform.OS === "web")
      return nativeUnavailable(
        "browser-preview",
        "Choose a photo in the mobile app.",
      );
    try {
      const picker = await import("expo-image-picker");
      if (
        source === "camera" &&
        !(await picker.requestCameraPermissionsAsync()).granted
      )
        return nativeUnavailable(
          "permission-denied",
          "Allow camera access in Settings or choose a saved photo.",
        );
      const options: import("expo-image-picker").ImagePickerOptions = {
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        shape: "oval",
        quality: 0.82,
      };
      const result =
        source === "camera"
          ? await picker.launchCameraAsync(options)
          : await picker.launchImageLibraryAsync(options);
      if (result.canceled)
        return nativeUnavailable("cancelled", "No photo selected.");
      const asset = result.assets[0];
      if (
        !asset?.uri ||
        !asset.width ||
        !asset.height ||
        Math.abs(asset.width - asset.height) > 1
      )
        return nativeUnavailable(
          "unknown",
          "Choose a photo and crop it to a square.",
        );
      if (asset.fileSize && asset.fileSize > 5242880)
        return nativeUnavailable(
          "unknown",
          "Choose a smaller photo, up to 5 MB.",
        );
      const type = asset.mimeType || "image/jpeg";
      const ext =
        type === "image/jpeg"
          ? "jpg"
          : type === "image/png"
            ? "png"
            : type === "image/webp"
              ? "webp"
              : "";
      if (!ext)
        return nativeUnavailable("unknown", "Choose a JPG, PNG or WebP photo.");
      return nativeSuccess({ uri: asset.uri, name: "profile." + ext, type });
    } catch {
      return nativeUnavailable(
        "unknown",
        "Could not open the photo. Please try again.",
      );
    }
  },
  async pickImage(): Promise<NativeServiceResult<PickedImage>> {
    const result = await fileService.pickImage();
    if (!result.ok) return result;
    return {
      ok: true,
      value: {
        uri: result.value.uri,
        name: result.value.name,
        type: result.value.type ?? "image/jpeg",
      },
    };
  },
  async capturePhoto(): Promise<NativeServiceResult<PickedImage>> {
    if (Platform.OS === "web")
      return nativeUnavailable(
        "browser-preview",
        "Take a photo in the mobile app, or choose an existing image.",
      );
    try {
      const picker = await import("expo-image-picker");
      const permission = await picker.requestCameraPermissionsAsync();
      if (!permission.granted)
        return nativeUnavailable(
          "permission-denied",
          "Allow camera access in Settings to take a cargo photo.",
        );
      const result = await picker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.82,
      });
      if (result.canceled)
        return nativeUnavailable("cancelled", "No photo taken.");
      const asset = result.assets[0];
      if (!asset?.uri)
        return nativeUnavailable(
          "unknown",
          "We could not read the photo. Please try again.",
        );
      return nativeSuccess({
        uri: asset.uri,
        name: asset.fileName || `cargo-${Date.now()}.jpg`,
        type: asset.mimeType || "image/jpeg",
      });
    } catch {
      return nativeUnavailable(
        "unknown",
        "The camera could not open. Please try again or choose an existing photo.",
      );
    }
  },
};
