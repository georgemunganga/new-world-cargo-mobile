import { describe, expect, it } from "vitest";
import {
  mapPortalCustomer,
  mapPortalLoginSession,
  mapPortalSession,
  portalPasswordResetPayload,
  portalRegisterPayload,
  splitPortalName,
} from "../src/infrastructure/laravel/portal-auth-contract";

describe("mobile Laravel auth contract", () => {
  it("preserves separately entered names and compound surnames", () => {
    expect(
      portalRegisterPayload({
        name: "Mary Jane van der Merwe",
        firstName: "Mary Jane",
        lastName: "van der Merwe",
        email: "mary@example.com",
        phone: "+260971234567",
        city: "Lusaka",
        password: "password123",
      }),
    ).toMatchObject({ firstName: "Mary Jane", lastName: "van der Merwe" });
    expect(splitPortalName("Chanda John Mwila")).toEqual({
      firstName: "Chanda",
      lastName: "John Mwila",
    });
  });
  it("maps the CustomerPortalApi auth envelope into the mobile session model", () => {
    const session = mapPortalSession({
      data: {
        id: "1",
        firstName: "George",
        lastName: "Munganga",
        email: "george@example.com",
        phone: "+260971234567",
        avatar: "/storage/avatars/george.png",
        provider: "password",
        verified: true,
      },
      meta: {
        mobileSession: {
          token: "mobile-token",
          csrfToken: "mobile-csrf",
          expiresAt: "2026-10-14T00:00:00Z",
        },
      },
      requestId: "request-1",
    });

    expect(session).toMatchObject({
      token: "mobile-token",
      csrfToken: "mobile-csrf",
      expiresAt: "2026-10-14T00:00:00Z",
      customer: {
        id: "1",
        name: "George Munganga",
        email: "george@example.com",
        phone: "+260971234567",
        city: "Lusaka",
        avatarUrl: "/storage/avatars/george.png",
        portalEnabled: true,
      },
    });
  });

  it("rejects login responses that do not contain a mobile bearer token", () => {
    expect(() =>
      mapPortalLoginSession({
        data: {
          id: "1",
          firstName: "George",
          email: "george@example.com",
          verified: true,
        },
      }),
    ).toThrow("The server did not create a mobile session");
  });

  it("builds Laravel register payloads from the mobile domain input", () => {
    expect(
      portalRegisterPayload({
        name: "Thelma Sunyanga",
        email: "THELMA@EXAMPLE.COM",
        phone: "+260 97 000 0000",
        city: "Lusaka",
        password: "JesusisLord#202!",
      }),
    ).toEqual({
      firstName: "Thelma",
      lastName: "Sunyanga",
      email: "thelma@example.com",
      phone: "+260 97 000 0000",
      password: "JesusisLord#202!",
    });
  });

  it("keeps profile names compatible with Laravel firstName and lastName fields", () => {
    expect(splitPortalName("IT Department")).toEqual({
      firstName: "IT",
      lastName: "Department",
    });
    expect(
      mapPortalCustomer({
        id: 7,
        firstName: "IT",
        lastName: null,
        email: "it@example.com",
      }).name,
    ).toBe("IT");
  });

  it("uses a six-digit OTP for the Laravel password reset contract", () => {
    expect(
      portalPasswordResetPayload({
        challengeId: "george@example.com",
        code: "482913",
        password: "JesusisLord#202!",
      }),
    ).toEqual({
      identifier: "george@example.com",
      code: "482913",
      password: "JesusisLord#202!",
      password_confirmation: "JesusisLord#202!",
    });
  });
});

it("rejects an unverified, disabled or unidentified session", () => {
  for (const data of [
    { id: 1, verified: false },
    { id: 1, portalEnabled: false },
    { id: "" },
    { id: 0 },
  ]) {
    expect(() => mapPortalSession({ data })).toThrow();
  }
  expect(() =>
    mapPortalLoginSession({
      data: { id: 1 },
      meta: { mobileSession: { token: "  " } },
    }),
  ).toThrow();
});
