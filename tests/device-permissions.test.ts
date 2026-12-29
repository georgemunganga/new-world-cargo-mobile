import { afterEach, expect, it, vi } from "vitest";
import { PermissionsAndroid, Platform } from "react-native";
import { permissionService } from "../src/infrastructure/device/permission-service";
import { notificationService } from "../src/infrastructure/device/notification-service";

vi.mock("react-native", () => ({
  Platform: { OS: "android", Version: 32 },
  PermissionsAndroid: {
    PERMISSIONS: {
      POST_NOTIFICATIONS: "android.permission.POST_NOTIFICATIONS",
    },
    RESULTS: { GRANTED: "granted" },
    request: vi.fn(async () => "granted"),
  },
}));
vi.mock("expo-notifications", () => ({
  getPermissionsAsync: async () => ({ status: "granted" }),
  requestPermissionsAsync: async () => ({ status: "denied", granted: false }),
}));
vi.mock("expo-contacts", () => {
  throw new Error("Optional module missing");
});

afterEach(() => {
  Object.assign(Platform, { Version: 32 });
  vi.clearAllMocks();
});

it("uses Expo notification status below Android API 33", async () => {
  expect(await permissionService.getStatus("notifications")).toBe("granted");
  expect(await permissionService.request("notifications")).toBe("denied");
  expect(PermissionsAndroid.request).not.toHaveBeenCalled();
});

it("uses POST_NOTIFICATIONS on Android API 33 and later", async () => {
  Object.assign(Platform, { Version: 33 });
  expect(await permissionService.request("notifications")).toBe("granted");
  expect(PermissionsAndroid.request).toHaveBeenCalledWith(
    "android.permission.POST_NOTIFICATIONS",
  );
});

it("handles unavailable contacts and denied push permission", async () => {
  expect(await permissionService.request("contacts")).toBe("unavailable");
  expect(await notificationService.registerForPush()).toMatchObject({
    ok: false,
    reason: "permission-denied",
  });
});
