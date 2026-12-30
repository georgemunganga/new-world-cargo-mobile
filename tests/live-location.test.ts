import { expect, it } from "vitest";
import { authorizedPoint } from "../src/features/tracking/location-point";
import { ticketUrl } from "../src/infrastructure/realtime";
const position = {
  latitude: -15.5,
  longitude: 28.34,
  accuracyMeters: 20,
  capturedAt: 99,
  expiresAt: 150,
};
const watch = { serverTime: 100, watchUntil: 120, position };
it("expires coordinates at the earlier watch or position deadline", () => {
  expect(authorizedPoint(watch, 100, 2100)?.until).toBe(20100);
  expect(authorizedPoint(watch, 100, 20101)).toBeUndefined();
  expect(
    authorizedPoint(
      { ...watch, position: { ...position, expiresAt: 101 } },
      100,
      2100,
    ),
  ).toBeUndefined();
});
it("rejects absent, implausible and inaccurate points", () => {
  for (const value of [
    null,
    { ...position, accuracyMeters: 150 },
    { ...position, longitude: -200 },
  ])
    expect(
      authorizedPoint({ ...watch, position: value }, 0, 1),
    ).toBeUndefined();
});
it("clears expired and declined one-time replies", () => {
  const now = Math.floor(Date.now() / 1000);
  const reply = {
    ...position,
    status: "shared",
    capturedAt: now,
    expiresAt: now + 40,
  };
  expect(authorizedPoint(reply, 0, 0, now + 40)?.until).toBeLessThanOrEqual(
    20000,
  );
  expect(authorizedPoint(reply, 0, 0, now - 1)).toBeUndefined();
  expect(
    authorizedPoint({ ...reply, status: "unavailable" }, 0, 0, now + 10),
  ).toBeUndefined();
});
it("rejects a cross-host socket or a token in the URL", () => {
  const ticket = {
    url: "wss://api.example.org/connection/websocket",
    token: "device",
    expiresIn: 300,
  };
  expect(ticketUrl("https://api.example.org/api/v1", ticket)).toBe(ticket.url);
  expect(() => ticketUrl("https://other.example.org", ticket)).toThrow();
  expect(() =>
    ticketUrl("https://api.example.org", {
      ...ticket,
      url: ticket.url + "?token=device",
    }),
  ).toThrow();
});
