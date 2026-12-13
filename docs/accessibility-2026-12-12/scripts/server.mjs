import { createTopicCaches, createTopicRouter } from "../../../backend/topics.js";
/* global process, URL */
import { root } from "../../accessibility-2026-12-09/scripts/dependencies.mjs";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { configureAuth } from "../../../backend/auth.js";
import { createSavedPaperRouter, ensureSavedPaperIndexes } from "../../../backend/saved-papers.js";
import { createFollowedTopicRouter } from "../../../backend/followed-topics.js";
const require = createRequire(new URL("../../../package.json", import.meta.url));
const express = require("express");
const { MongoClient } = require("mongodb");
export async function start() {
  process.env.NODE_ENV = "test";
  delete process.env.RAILWAY_ENVIRONMENT_ID;
  const client = new MongoClient("mongodb://127.0.0.1:27928", { serverSelectionTimeoutMS: 8000 });
  await client.connect();
  const name = `paperpulse_a11y_test_${randomBytes(8).toString("hex")}`;
  const db = client.db(name),
    papers = db.collection("papers");
  const app = express();
  app.locals.db = db;
  await configureAuth(app, client, randomBytes(32).toString("hex"));
  await ensureSavedPaperIndexes(db.collection("savedPapers"));
  await db.collection("followedTopics").createIndex({ userId: 1, topicId: 1 }, { unique: true });
  app.use("/api/saved-papers", createSavedPaperRouter(db.collection("savedPapers"), papers));
  app.use(
    "/api/followed-topics",
    createFollowedTopicRouter(db.collection("followedTopics"), papers),
  );
  // Local fixture based on the topic integration test.
  await papers.insertOne({
    openAlexId: "https://openalex.org/W1",
    title: "Research on machine learning",
    publicationDate: new Date("2026-03-01"),
    citedByCount: 1,
    authors: [{ name: "Test Author" }],
    institutions: [{ id: "https://openalex.org/I1", name: "University One", country: "US" }],
    primaryTopic: { id: "https://openalex.org/T1", name: "Machine learning" },
    topics: [],
  });
  const caches = createTopicCaches(papers, db.collection("appCache"));
  app.use("/api/topics", createTopicRouter(caches));
  app.get("/api/papers", async (_req, res) => res.json({ papers: await papers.find().toArray() }));
  app.use(express.static(root + "/frontend/dist"));
  app.get(
    ["/", "/papers", "/analysis", "/rankings", "/saved-papers", "/my-topics", "/settings"],
    (_req, res) => res.sendFile(root + "/frontend/dist/index.html"),
  );
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    db,
    async stop() {
      await new Promise((r) => server.close(r));
      if (!/^paperpulse_a11y_test_[a-f0-9]{16}$/.test(name)) throw Error("Unsafe cleanup target");
      caches.stop();
      await db.dropDatabase();
      await client.close();
    },
  };
}
