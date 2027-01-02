import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createConnectionStatus } from "../src/infrastructure/api/connection-status";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

function pending() {
  let finish!: () => void;
  const request = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { request, finish };
}

it("ignores brief drops and clears the offline message on recovery", () => {
  const status = createConnectionStatus();
  status.setOnline(false);
  vi.advanceTimersByTime(5999);
  status.setOnline(true);
  vi.advanceTimersByTime(2000);
  expect(status.snapshot()).toBeNull();
  status.setOnline(false);
  vi.advanceTimersByTime(6000);
  status.setOnline(false);
  expect(status.snapshot()).toBe("offline");
  status.setOnline(true);
  expect(status.snapshot()).toBeNull();
});

it("waits for the last slow request and ignores fast responses", async () => {
  const status = createConnectionStatus();
  const first = pending(),
    second = pending();
  const a = status.monitor(first.request),
    b = status.monitor(second.request);
  vi.advanceTimersByTime(11999);
  expect(status.snapshot()).toBeNull();
  vi.advanceTimersByTime(1);
  await status.monitor(Promise.resolve(42));
  first.finish();
  await a;
  expect(status.snapshot()).toBe("slow");
  second.finish();
  await b;
  expect(status.snapshot()).toBeNull();
});

it("prioritizes offline and respects dismissal during a continuous outage", async () => {
  const status = createConnectionStatus();
  const job = pending();
  const task = status.monitor(job.request);
  vi.advanceTimersByTime(12000);
  status.setOnline(false);
  vi.advanceTimersByTime(6000);
  status.setOnline(false);
  job.finish();
  await task;
  expect(status.snapshot()).toBe("offline");
  status.dismiss();
  status.setOnline(false);
  vi.advanceTimersByTime(3000);
  expect(status.snapshot()).toBeNull();
});

it("keeps the modal open until dismissal or completion and suppresses repeated slow polling", async () => {
  const status = createConnectionStatus();
  for (let i = 0; i < 2; i++) {
    const job = pending();
    const task = status.monitor(job.request);
    vi.advanceTimersByTime(12000);
    expect(status.snapshot()).toBe(i === 0 ? "slow" : null);
    vi.advanceTimersByTime(9000);
    expect(status.snapshot()).toBe(i === 0 ? "slow" : null);
    status.dismiss();
    expect(status.snapshot()).toBeNull();
    job.finish();
    await task;
  }
});

it("preserves errors and clears the timer after cancellation", async () => {
  const status = createConnectionStatus();
  await expect(
    status.monitor(Promise.reject(Error("cancelled"))),
  ).rejects.toThrow("cancelled");
  expect(vi.getTimerCount()).toBe(0);
});

it("asks for a fresh network reading after failed requests without flooding the phone", async () => {
  const status = createConnectionStatus();
  const check = vi.fn();
  const stop = status.onRecheck(check);
  for (const name of ["AbortError", "TypeError", "TypeError"]) {
    await status.monitor(Promise.reject({ name })).catch(() => {});
    if (name === "AbortError") expect(check).not.toHaveBeenCalled();
  }
  expect(check).toHaveBeenCalledTimes(1);
  stop();
  vi.advanceTimersByTime(6000);
  await status.monitor(Promise.reject(Error())).catch(() => {});
  expect(check).toHaveBeenCalledTimes(1);
});

it("keeps one offline dialog until recovery and re-arms after reconnect", () => {
  const status = createConnectionStatus();
  const events = vi.fn();
  const unsubscribe = status.subscribe(events);
  status.setOnline(false);
  vi.advanceTimersByTime(30000);
  status.setOnline(false);
  expect(events).toHaveBeenCalledTimes(1);
  expect(status.snapshot()).toBe("offline");
  status.setOnline(true);
  expect(status.snapshot()).toBeNull();
  status.setOnline(false);
  vi.advanceTimersByTime(6000);
  status.setOnline(false);
  expect(status.snapshot()).toBe("offline");
  expect(events).toHaveBeenCalledTimes(3);
  unsubscribe();
});

it("waits for a fresh negative reading before pausing queries or showing offline", () => {
  const status = createConnectionStatus();
  const check = vi.fn();
  status.onRecheck(check);
  status.setOnline(false);
  vi.advanceTimersByTime(3000);
  status.setOnline(false);
  vi.advanceTimersByTime(2999);
  expect(check).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(check).toHaveBeenCalledTimes(1);
  expect(status.snapshot()).toBeNull();
  expect(status.isOnline()).toBe(true);
  status.setOnline(false);
  expect(status.snapshot()).toBe("offline");
  expect(status.isOnline()).toBe(false);
  status.dismiss();
  expect(status.isOnline()).toBe(false);
  status.setOnline(true);
  expect(status.isOnline()).toBe(true);
  status.setOnline(false);
  vi.advanceTimersByTime(6000);
  status.setOnline(false);
  expect(status.isOnline()).toBe(false);
  expect(status.snapshot()).toBeNull();
});

it("ignores unknown reachability, background drops and short interruptions", async () => {
  const status = createConnectionStatus();
  const refresh = vi.fn();
  status.onRecheck(refresh);
  status.setOnline(false);
  status.setOnline(null);
  vi.advanceTimersByTime(7000);
  status.setOnline(false);
  await status.monitor(Promise.resolve("ok"));
  vi.advanceTimersByTime(7000);
  const job = pending();
  const task = status.monitor(job.request);
  status.setOnline(false);
  status.setActive(false);
  vi.advanceTimersByTime(7000);
  status.setActive(true);
  vi.advanceTimersByTime(7000);
  expect(refresh).not.toHaveBeenCalled();
  expect(status.snapshot()).toBeNull();
  job.finish();
  await task;
});

it("does not warn about one slow request while other requests are succeeding", async () => {
  const status = createConnectionStatus();
  const job = pending();
  const task = status.monitor(job.request);
  vi.advanceTimersByTime(10000);
  await status.monitor(Promise.resolve("ok"));
  vi.advanceTimersByTime(2000);
  expect(status.snapshot()).toBeNull();
  job.finish();
  await task;
});

it("gives uploads more time than standard requests", async () => {
  const status = createConnectionStatus();
  const job = pending();
  const task = status.monitor(job.request, "upload");
  vi.advanceTimersByTime(29999);
  expect(status.snapshot()).toBeNull();
  vi.advanceTimersByTime(1);
  expect(status.snapshot()).toBe("slow");
  job.finish();
  await task;
  expect(status.snapshot()).toBeNull();
});
