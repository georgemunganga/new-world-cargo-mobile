import { expect, it, vi } from "vitest";
import { canRestoreOffline } from "../src/infrastructure/storage/session-validation";
const saved = {
  customer: {
    id: "1",
    name: "Test",
    phone: "123",
    city: "Lusaka",
    portalEnabled: true,
    verified: true,
  },
  token: "synthetic",
  expiresAt: "2030-01-01T00:00:00Z",
};
it("limits offline startup to unexpired verified sessions on transient failures", () => {
  for (const err of ["NETWORK_UNAVAILABLE", "TIMEOUT"]) {
    expect(canRestoreOffline(saved, err, 0)).toBe(true);
    expect(canRestoreOffline(saved, err, Date.parse(saved.expiresAt))).toBe(
      false,
    );
    expect(canRestoreOffline({ ...saved, expiresAt: "invalid" }, err, 0)).toBe(
      false,
    );
    expect(
      canRestoreOffline(
        { ...saved, customer: { ...saved.customer, verified: false } },
        err,
        0,
      ),
    ).toBe(false);
  }
  for (const err of ["UNAUTHENTICATED", "FORBIDDEN", "SERVER_ERROR", "UNKNOWN"])
    expect(canRestoreOffline(saved, err, 0)).toBe(false);
});

import { laravelAuthRepository } from "../src/infrastructure/laravel/laravel-auth-adapter";
import { apiClient } from "../src/infrastructure/api/client";
import { MobileApiError } from "../src/infrastructure/api/errors";

vi.mock("@/src/infrastructure/core/auth", () => ({
  getSessionToken: async () => "synthetic",
  getSessionCsrfToken: async () => null,
}));

it("routes a forbidden session through the same startup cleanup as an expired token", async () => {
  const request = vi.spyOn(apiClient, "get");
  try {
    for (const error of [
      new MobileApiError("UNAUTHENTICATED", "Expired", { status: 401 }),
      new MobileApiError("FORBIDDEN", "Access removed", { status: 403 }),
      new MobileApiError("UNKNOWN", "Access removed", { status: 403 }),
    ]) {
      request.mockRejectedValueOnce(error);
      await expect(laravelAuthRepository.restoreSession()).resolves.toBeNull();
    }
    const offline = new MobileApiError("NETWORK_UNAVAILABLE", "Offline");
    request.mockRejectedValueOnce(offline);
    await expect(laravelAuthRepository.restoreSession()).rejects.toBe(offline);
  } finally {
    request.mockRestore();
  }
});
