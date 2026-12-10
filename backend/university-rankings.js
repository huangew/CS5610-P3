import { Router } from "express";
import { rankRows } from "./rankings.js";
import { createWeeklyCache } from "./weekly-cache.js";
import { researchFields } from "../shared/researchFields.mjs";

export async function ensureUniversityRankingIndexes(papers) {
  await papers.createIndex({ "primaryTopic.fieldId": 1 }, { name: "papers_primary_field" });
}

export function universityField(value = "") {
  if (typeof value !== "string") throw new Error("field must be an OpenAlex research field ID.");
  const id = value.replace(/^https:\/\/openalex\.org\/fields\//, "");
  if (id && !researchFields.some((field) => field.id === id))
    throw new Error("Choose a supported OpenAlex research field.");
  return id;
}

export function universityCountry(value = "") {
  if (!["", "US", "CA"].includes(value))
    throw new Error("country must be US or CA, or omitted for all universities.");
  return value;
}

export async function calculateUniversityRankings(papers, selectedField = "") {
  const field = universityField(selectedField);
  const universities = await papers
    .aggregate(
      [
        ...(field
          ? [{ $match: { "primaryTopic.fieldId": `https://openalex.org/fields/${field}` } }]
          : []),
        {
          $project: {
            institutions: 1,
            citations: {
              $cond: [
                { $and: [{ $isNumber: "$citedByCount" }, { $gte: ["$citedByCount", 0] }] },
                "$citedByCount",
                null,
              ],
            },
          },
        },
        { $unwind: "$institutions" },
        { $match: { "institutions.id": { $regex: "^https://openalex\\.org/I[1-9][0-9]*$" } } },
        {
          $group: {
            _id: { paper: "$_id", university: "$institutions.id" },
            name: { $max: "$institutions.name" },
            country: { $max: "$institutions.country" },
            citations: { $first: "$citations" },
          },
        },
        {
          $group: {
            _id: "$_id.university",
            name: { $max: "$name" },
            country: { $max: "$country" },
            papers: { $sum: 1 },
            citations: { $sum: "$citations" },
            citationKnown: { $sum: { $cond: [{ $ne: ["$citations", null] }, 1, 0] } },
          },
        },
        {
          $project: {
            _id: 0,
            id: "$_id",
            name: { $ifNull: ["$name", "$_id"] },
            country: 1,
            papers: 1,
            citations: 1,
            citationKnown: 1,
            meanCitations: {
              $cond: [
                { $gt: ["$citationKnown", 0] },
                { $divide: ["$citations", "$citationKnown"] },
                null,
              ],
            },
          },
        },
      ],
      { maxTimeMS: 120000, allowDiskUse: true },
    )
    .toArray();
  return { universities, field };
}

export function selectUniversityRankings(snapshot, country = "") {
  universityCountry(country);
  const rows = snapshot.universities.filter((row) => !country || row.country === country);
  const known = rows.filter((row) => row.citationKnown > 0);
  return {
    scope: { country, field: snapshot.field ?? "" },
    total: rows.length,
    limit: 100,
    calculatedAt: snapshot.calculatedAt,
    nextRefreshAt: snapshot.nextRefreshAt,
    byPapers: rankRows(rows, "papers").slice(0, 100),
    byCitations: rankRows(known, "citations").slice(0, 100),
    byMeanCitations: rankRows(known, "meanCitations").slice(0, 100),
  };
}

export function universityIdentity(value) {
  const id =
    typeof value === "string"
      ? value.match(/^(?:https:\/\/openalex\.org\/)?(I[1-9][0-9]{0,19})$/)?.[1]
      : null;
  if (!id) throw new Error("Choose two valid OpenAlex university IDs.");
  return `https://openalex.org/${id}`;
}

function scopeMetadata(snapshot, country) {
  return {
    scope: { country, field: snapshot.field ?? "" },
    calculatedAt: snapshot.calculatedAt,
    nextRefreshAt: snapshot.nextRefreshAt,
  };
}

export function universityCatalog(snapshot, country = "") {
  universityCountry(country);
  return {
    ...scopeMetadata(snapshot, country),
    universities: snapshot.universities
      .filter((row) => !country || row.country === country)
      .map(({ id, name, country }) => ({ id, name, country }))
      .sort((a, b) => a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id)),
  };
}

export function compareUniversityRankings(snapshot, country, first, second) {
  universityCountry(country);
  const ids = [universityIdentity(first), universityIdentity(second)];
  if (ids[0] === ids[1]) throw new Error("Choose two different universities.");
  const universities = ids.map((id) =>
    snapshot.universities.find((row) => row.id === id && (!country || row.country === country)),
  );
  if (universities.some((row) => !row)) {
    const error = new Error(
      "One or both universities have no papers in the selected country and research field.",
    );
    error.status = 404;
    throw error;
  }
  return { ...scopeMetadata(snapshot, country), universities };
}

export function createUniversityRankingsCache(papers, snapshots) {
  const caches = new Map();
  return {
    get(selectedField = "") {
      const field = universityField(selectedField);
      if (!caches.has(field))
        caches.set(
          field,
          createWeeklyCache(snapshots, {
            id: `university-rankings-v1${field ? `:field-${field}` : ""}`,
            calculate: () => calculateUniversityRankings(papers, field),
            label: "University rankings",
          }),
        );
      return caches.get(field).get();
    },
    stop() {
      for (const cache of caches.values()) cache.stop();
    },
  };
}

export function createUniversityRankingsRouter(cache) {
  const router = Router();
  function handle(build, comparison = false) {
    return async (req, res) => {
      let country;
      let field;
      let left, right;
      try {
        const allowed = ["country", "field", ...(comparison ? ["left", "right"] : [])];
        if (Object.keys(req.query).some((key) => !allowed.includes(key)))
          throw new Error("Unsupported university ranking filter.");
        country = universityCountry(req.query.country);
        field = universityField(req.query.field);
        if (comparison) {
          left = universityIdentity(req.query.left);
          right = universityIdentity(req.query.right);
          if (left === right) throw new Error("Choose two different universities.");
        }
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      try {
        const data = build(await cache.get(field), country, left, right);
        const maxAge = Math.max(
          0,
          Math.floor((Date.parse(data.nextRefreshAt) - Date.now()) / 1000),
        );
        return res.set("Cache-Control", `public, max-age=${maxAge}`).json(data);
      } catch (error) {
        if (error.status === 404) return res.status(404).json({ error: error.message });
        console.error(`University rankings unavailable (${error.name}).`);
        return res
          .status(503)
          .json({ error: "University rankings are temporarily unavailable. Please try again." });
      }
    };
  }
  router.get("/", handle(selectUniversityRankings));
  router.get("/catalog", handle(universityCatalog));
  router.get("/compare", handle(compareUniversityRankings, true));
  return router;
}
