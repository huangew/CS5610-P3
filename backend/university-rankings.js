import { Router } from "express";
import { rankRows } from "./rankings.js";
import { createWeeklyCache } from "./weekly-cache.js";

export function universityCountry(value = "") {
  if (!["", "US", "CA"].includes(value))
    throw new Error("country must be US or CA, or omitted for all universities.");
  return value;
}

export async function calculateUniversityRankings(papers) {
  const universities = await papers
    .aggregate(
      [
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
  return { universities };
}

export function selectUniversityRankings(snapshot, country = "") {
  universityCountry(country);
  const rows = snapshot.universities.filter((row) => !country || row.country === country);
  const known = rows.filter((row) => row.citationKnown > 0);
  return {
    scope: { country },
    total: rows.length,
    limit: 100,
    calculatedAt: snapshot.calculatedAt,
    nextRefreshAt: snapshot.nextRefreshAt,
    byPapers: rankRows(rows, "papers").slice(0, 100),
    byCitations: rankRows(known, "citations").slice(0, 100),
    byMeanCitations: rankRows(known, "meanCitations").slice(0, 100),
  };
}

export function createUniversityRankingsCache(papers, snapshots) {
  return createWeeklyCache(snapshots, {
    id: "university-rankings-v1",
    calculate: () => calculateUniversityRankings(papers),
    label: "University rankings",
  });
}

export function createUniversityRankingsRouter(cache) {
  const router = Router();
  router.get("/", async (req, res) => {
    let country;
    try {
      if (Object.keys(req.query).some((key) => key !== "country"))
        throw new Error("Unsupported university ranking filter.");
      country = universityCountry(req.query.country);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    try {
      const data = selectUniversityRankings(await cache.get(), country);
      const maxAge = Math.max(0, Math.floor((Date.parse(data.nextRefreshAt) - Date.now()) / 1000));
      return res.set("Cache-Control", `public, max-age=${maxAge}`).json(data);
    } catch (error) {
      console.error(`University rankings unavailable (${error.name}).`);
      return res
        .status(503)
        .json({ error: "University rankings are temporarily unavailable. Please try again." });
    }
  });
  return router;
}
