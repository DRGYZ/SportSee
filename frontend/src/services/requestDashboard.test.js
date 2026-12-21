import assert from "node:assert/strict";
import test from "node:test";
import { requestDashboard } from "./requestDashboard.js";

const missing = () => Object.assign(new Error("HTTP 404"), { status: 404 });

function sourceWithMissingActivity(profile) {
  return {
    getUserMainData: profile,
    getUserActivity: async () => { throw missing(); },
    getUserAverageSessions: async () => ({}),
    getUserPerformance: async () => ({}),
  };
}

test("a missing metric cannot mark an existing athlete as unknown", async () => {
  const source = sourceWithMissingActivity(async () => ({ data: { id: 12 } }));
  await assert.rejects(requestDashboard(source, "12"), failure => {
    assert.equal(failure.status, undefined);
    assert.equal(failure.cause.status, 404);
    return true;
  });
});

test("a slower profile response still determines whether the athlete exists", async () => {
  const error = missing();
  const source = sourceWithMissingActivity(async () => {
    await new Promise(resolve => setImmediate(resolve));
    throw error;
  });
  await assert.rejects(requestDashboard(source, "12"), failure => failure === error);
});

test("a failed request cancels pending siblings without aborting the caller", async () => {
  const caller = new AbortController();
  const source = sourceWithMissingActivity(async () => ({ data: { id: 12 } }));
  let cancelled = false;
  source.getUserPerformance = (_, signal) => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => {
      cancelled = true;
      reject(signal.reason);
    });
  });
  await assert.rejects(requestDashboard(source, "12", caller.signal), /indisponible/);
  assert(cancelled);
  assert(!caller.signal.aborted);
});

test("navigation cancels all four in-flight requests", async () => {
  const caller = new AbortController();
  const source = sourceWithMissingActivity();
  let cancelled = 0;
  for (const key of Object.keys(source)) {
    source[key] = (_, signal) => new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => {
        cancelled++;
        reject(signal.reason);
      });
    });
  }
  const pending = requestDashboard(source, "12", caller.signal);
  caller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(cancelled, 4);
});
