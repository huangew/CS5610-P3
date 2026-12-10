import assert from "node:assert/strict";
import { test } from "node:test";

const snapshot = (country, field = "") => ({
  scope: { country, field },
  byPapers: [],
  byCitations: [],
  byMeanCitations: [],
  nextRefreshAt: new Date(Date.now() + 86400000).toISOString(),
});
function storage(t, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
}

test("country snapshots never mix and concurrent identical requests share one fetch", async (t) => {
  storage(t, { getItem: () => null, setItem() {} });
  const fetch = t.mock.method(globalThis, "fetch", async (url) => ({
    ok: true,
    json: async () => {
      const params = new URL(url, "http://localhost").searchParams;
      return snapshot(params.get("country") ?? "", params.get("field") ?? "");
    },
  }));
  const cache = await import("./universityRankingsCache.js?countries");
  const [ca, same, us] = await Promise.all([
    cache.loadUniversityRankings("CA"),
    cache.loadUniversityRankings("CA"),
    cache.loadUniversityRankings("US"),
  ]);
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(ca, same);
  assert.equal(us.scope.country, "US");
  assert.equal(cache.readUniversityRankings("CA").scope.country, "CA");
  await cache.loadUniversityRankings("CA");
  assert.equal(fetch.mock.callCount(), 2);
  const field = await cache.loadUniversityRankings("CA", "17");
  assert.equal(field.scope.field, "17");
  assert.equal(fetch.mock.callCount(), 3);
  assert.equal(cache.readUniversityRankings("CA").scope.field, "");
  assert.equal(cache.readUniversityRankings("CA", "17").scope.field, "17");
});

test("an unavailable scope cannot display another country's cached result", async (t) => {
  const old = { ...snapshot("CA"), nextRefreshAt: "2020-01-01T00:00:00Z" };
  storage(t, { getItem: () => JSON.stringify(old), setItem() {} });
  t.mock.method(globalThis, "fetch", async () => ({ ok: false }));
  const cache = await import("./universityRankingsCache.js?failure");
  await assert.rejects(cache.loadUniversityRankings("US"));
  assert.equal(cache.readUniversityRankings("US"), null);
  assert.deepEqual(cache.readUniversityRankings("CA"), old);
});

test("a response with the wrong scope is rejected and blocked storage still permits requests", async (t) => {
  storage(t, {
    getItem() {
      throw new Error("Blocked");
    },
    setItem() {
      throw new Error("Blocked");
    },
  });
  const fetch = t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    json: async () => snapshot("US"),
  }));
  const cache = await import("./universityRankingsCache.js?blocked");
  await assert.rejects(cache.loadUniversityRankings("CA"));
  assert.equal(cache.readUniversityRankings("CA"), null);
  fetch.mock.mockImplementation(async () => ({ ok: true, json: async () => snapshot("CA") }));
  assert.equal((await cache.loadUniversityRankings("CA")).scope.country, "CA");
});
