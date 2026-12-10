/* global process, Buffer, URL, fetch */
import { root } from "./dependencies.mjs";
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
  process.loadEnvFile(root + "/.env");
  process.env.NODE_ENV = "test";
  delete process.env.RAILWAY_ENVIRONMENT_ID;
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  await client.connect();
  const name = `paperpulse_a11y_test_${randomBytes(8).toString("hex")}`;
  const db = client.db(name),
    papers = client.db("paperpulse").collection("papers");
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
  // Public API GETs read the running app. No source-paper writes or user cookies are forwarded.
  app.use("/api", async (req, res) => {
    if (req.method !== "GET") return res.status(405).end();
    try {
      const r = await fetch(
        (process.env.PAPERPULSE_API_URL || "http://localhost:3000") + req.originalUrl,
      );
      res
        .status(r.status)
        .set("Content-Type", r.headers.get("content-type") || "application/json")
        .send(Buffer.from(await r.arrayBuffer()));
    } catch {
      res.status(503).json({ error: "Public audit data unavailable" });
    }
  });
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
      await db.dropDatabase();
      await client.close();
    },
  };
}
