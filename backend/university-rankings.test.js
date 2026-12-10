import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { MongoClient } from "mongodb";
import {
  calculateUniversityRankings,
  createUniversityRankingsCache,
  createUniversityRankingsRouter,
  selectUniversityRankings,
  universityCountry,
  universityField,
  universityCatalog,
  compareUniversityRankings,
  universityIdentity,
} from "./university-rankings.js";

test("country scopes reject repeated values, objects and unsupported countries", () => {
  assert.equal(universityCountry(undefined), "");
  for (const value of ["US", "CA", ""]) assert.equal(universityCountry(value), value);
  for (const value of [["US", "CA"], { $ne: "" }, "GB", null])
    assert.throws(() => universityCountry(value));
});

test("research fields normalize OpenAlex IDs and reject topics, objects and unknown IDs", () => {
  assert.equal(universityField(undefined), "");
  assert.equal(universityField("https://openalex.org/fields/17"), "17");
  assert.equal(universityField("27"), "27");
  for (const value of [["17"], { $ne: "" }, "T17", "1700", "99", null])
    assert.throws(() => universityField(value));
});

test("comparison includes universities below the ranking cutoff and preserves missing citations", () => {
  const universities = Array.from({ length: 102 }, (_, i) => ({
    id: `https://openalex.org/I${i + 1}`,
    name: `University ${i + 1}`,
    country: "US",
    papers: 102 - i,
    citations: i === 101 ? 0 : 10,
    citationKnown: i === 101 ? 0 : 1,
    meanCitations: i === 101 ? null : 10,
  }));
  const snapshot = { universities, field: "17", calculatedAt: "2026-12-09T00:00:00Z" };
  assert.equal(universityCatalog(snapshot, "US").universities.length, 102);
  assert(!selectUniversityRankings(snapshot).byPapers.some((row) => row.id.endsWith("/I102")));
  const comparison = compareUniversityRankings(snapshot, "US", "I101", "https://openalex.org/I102");
  assert.deepEqual(
    comparison.universities.map((row) => row.papers),
    [2, 1],
  );
  assert.equal(comparison.universities[1].meanCitations, null);
  assert.equal(comparison.universities[1].citationKnown, 0);
  assert.deepEqual(comparison.scope, { country: "US", field: "17" });
  assert.equal(comparison.calculatedAt, snapshot.calculatedAt);
  assert.throws(
    () => compareUniversityRankings(snapshot, "US", "I1", "https://openalex.org/I1"),
    /different/,
  );
  assert.throws(() => compareUniversityRankings(snapshot, "CA", "I1", "I2"), /no papers/);
  for (const value of [undefined, ["I1"], { $ne: "" }, "I0", "T1", "https://evil.org/I1"])
    assert.throws(() => universityIdentity(value));
});

test("country ranks are recomputed across the complete population before the top-100 cutoff", () => {
  const universities = Array.from({ length: 101 }, (_, i) => ({
    id: `I${i + 1}`,
    name: `US ${i}`,
    country: "US",
    papers: 200 - i,
    citations: 200 - i,
    citationKnown: 1,
    meanCitations: 200 - i,
  }));
  universities.push({
    id: "I999",
    name: "Canada",
    country: "CA",
    papers: 1,
    citations: 1,
    citationKnown: 1,
    meanCitations: 1,
  });
  assert(!selectUniversityRankings({ universities }).byPapers.some((row) => row.country === "CA"));
  const canada = selectUniversityRankings({ universities }, "CA");
  assert.equal(canada.byPapers[0].id, "I999");
  assert.equal(canada.byPapers[0].rank, 1);
});

test(
  "university ranking aggregation and public API with isolated MongoDB",
  { skip: !process.env.MONGODB_URI, timeout: 60000 },
  async (t) => {
    const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    const dbName = `paperpulse_rankings_test_${randomBytes(8).toString("hex")}`;
    const db = client.db(dbName);
    let server, cache;
    const id = (value) => `https://openalex.org/${value}`;
    try {
      await client.connect();
      const us = { id: id("I1"), name: "US One", country: "US" };
      const ca = { id: id("I2"), name: "CA One", country: "CA" };
      const other = { id: id("I3"), name: "US Two", country: "US" };
      const unknown = { id: id("I4"), name: "Unknown citations", country: "US" };
      const papers = db.collection("papers");
      await papers.insertMany(
        [
          { institutions: [us, us, ca], citedByCount: 10 },
          { institutions: [us], citedByCount: 0 },
          { institutions: [ca], citedByCount: 30 },
          { institutions: [other] },
          { institutions: [other], citedByCount: 20 },
          { institutions: [unknown], citedByCount: null },
          { institutions: [us], citedByCount: -1 },
        ].map((paper, index) => ({
          ...paper,
          openAlexId: id(`W${index + 1}`),
          ...(index < 6
            ? {
                primaryTopic: {
                  fieldId: `https://openalex.org/fields/${[2, 4].includes(index) ? "27" : "17"}`,
                },
              }
            : {}),
          topics: [{ fieldId: "https://openalex.org/fields/17" }],
        })),
      );
      await t.test(
        "field and country combine using primary fields, without including secondary tags or missing fields",
        async () => {
          const cs = await calculateUniversityRankings(papers, "17");
          const canada = selectUniversityRankings(cs, "CA");
          assert.equal(canada.scope.field, "17");
          assert.equal(canada.byPapers[0].papers, 1);
          assert.equal(canada.byPapers[0].citations, 10);
          const medicine = selectUniversityRankings(
            await calculateUniversityRankings(papers, "27"),
            "US",
          );
          assert.equal(medicine.byPapers.length, 1);
          assert.equal(medicine.byPapers[0].id, other.id);
          assert.equal(medicine.byPapers[0].meanCitations, 20);
          assert.equal(
            selectUniversityRankings(await calculateUniversityRankings(papers, "36")).total,
            0,
          );
        },
      );
      const snapshot = await calculateUniversityRankings(papers);
      await t.test(
        "collaborations count once per university and means exclude unknown citations",
        () => {
          const row = snapshot.universities.find((row) => row.id === us.id);
          assert.equal(row.papers, 3);
          assert.equal(row.citations, 10);
          assert.equal(row.citationKnown, 2);
          assert.equal(row.meanCitations, 5);
          const all = selectUniversityRankings(snapshot);
          assert.deepEqual(
            all.byPapers.map((row) => row.rank),
            [1, 2, 2, 4],
          );
          assert.deepEqual(
            all.byMeanCitations.map((row) => row.rank),
            [1, 1, 3],
          );
          assert.equal(all.byPapers.find((row) => row.id === unknown.id).meanCitations, null);
          assert(!all.byCitations.some((row) => row.id === unknown.id));
          const canada = selectUniversityRankings(snapshot, "CA");
          assert.equal(canada.byPapers[0].papers, 2);
          assert.equal(canada.byPapers[0].citations, 40);
        },
      );
      cache = createUniversityRankingsCache(papers, db.collection("appCache"));
      const app = express();
      app.use("/api/rankings/universities", createUniversityRankingsRouter(cache));
      server = app.listen(0, "127.0.0.1");
      await once(server, "listening");
      const base = `http://127.0.0.1:${server.address().port}/api/rankings/universities`;
      await t.test("API scopes, snapshot caching and invalid query values", async () => {
        const response = await fetch(`${base}?country=CA`);
        assert.equal(response.status, 200);
        assert.match(response.headers.get("cache-control"), /^public/);
        const body = await response.json();
        assert.equal(body.scope.country, "CA");
        assert.equal(body.byPapers.length, 1);
        assert.equal(body.byPapers[0].rank, 1);
        assert(Number.isFinite(Date.parse(body.calculatedAt)));
        assert.equal((await fetch(`${base}?country=GB`)).status, 400);
        assert.equal((await fetch(`${base}?country=US&country=CA`)).status, 400);
        assert.equal((await fetch(`${base}?country[$ne]=US`)).status, 400);
        const scoped = await (await fetch(`${base}?country=CA&field=17`)).json();
        assert.deepEqual(scoped.scope, { country: "CA", field: "17" });
        assert.equal(scoped.byPapers[0].papers, 1);
        assert.equal((await fetch(`${base}?field=17&field=27`)).status, 400);
        assert.equal((await fetch(`${base}?field=999`)).status, 400);
        const catalog = await (await fetch(`${base}/catalog?country=US&field=17`)).json();
        assert.equal(catalog.universities.length, 3);
        const compared = await (
          await fetch(`${base}/compare?country=US&field=17&left=I1&right=I3`)
        ).json();
        assert.deepEqual(compared.scope, { country: "US", field: "17" });
        assert.deepEqual(
          compared.universities.map((row) => row.papers),
          [2, 1],
        );
        assert.equal(compared.universities[0].meanCitations, 5);
        assert.equal(compared.universities[1].meanCitations, null);
        assert.equal(compared.calculatedAt, catalog.calculatedAt);
        assert.equal((await fetch(`${base}/compare?left=I1&right=I1`)).status, 400);
        assert.equal((await fetch(`${base}/compare?left=I1`)).status, 400);
        assert.equal((await fetch(`${base}/compare?left=I1&left=I2&right=I3`)).status, 400);
        assert.equal((await fetch(`${base}/compare?country=CA&left=I1&right=I2`)).status, 404);
        assert.equal((await fetch(`${base}/compare?left=I999&right=I2`)).status, 404);
      });
    } finally {
      cache?.stop();
      if (server) await new Promise((resolve) => server.close(resolve));
      try {
        assert(dbName.startsWith("paperpulse_rankings_test_"));
        await db.dropDatabase();
      } finally {
        await client.close();
      }
    }
  },
);
