import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePaperQuery } from "../../backend/papers.js";
import {
  defaultPaperSearch,
  hasPaperSearchChanges,
  paperSearchParams,
  readPaperSearch,
} from "./paperSearchState.js";

test("bookmarked searches preserve every applied filter, sort and page accepted by the API", () => {
  const query = readPaperSearch(
    "?subject=large+language&author=Qin&topic=Topic+Modeling&institution=I58610484&month=2026-05&sort=citations_asc&page=3",
  );
  const params = paperSearchParams(query);
  assert.deepEqual(readPaperSearch(params), query);
  const parsed = parsePaperQuery(Object.fromEntries(params));
  assert.equal(parsed.page, 3);
  assert.equal(parsed.direction, 1);
  assert.equal(parsed.filter.title.$regex, "large language");
  assert.equal(parsed.filter["institutions.id"], "https://openalex.org/I58610484");
  assert.equal(parsed.filter.publicationDate.$gte.toISOString(), "2026-05-01T00:00:00.000Z");
});

test("invalid URL filters fall back to browsing without sending invalid requests", () => {
  const query = readPaperSearch(
    "?institution=javascript:alert(1)&month=2026-13&sort=wrong&page=9007199254740991",
  );
  assert.deepEqual(query, defaultPaperSearch);
  assert.doesNotThrow(() => parsePaperQuery(Object.fromEntries(paperSearchParams(query))));
  const long = readPaperSearch(`?subject=${"x".repeat(140)}`);
  assert.equal(long.subject.length, 120);
});

test("unapplied changes include university and month but ignore harmless surrounding spaces", () => {
  const applied = { ...defaultPaperSearch, subject: "large language" };
  assert.equal(hasPaperSearchChanges({ ...applied, subject: " large language " }, applied), false);
  assert.equal(hasPaperSearchChanges({ ...applied, month: "2026-05" }, applied), true);
  assert.equal(
    hasPaperSearchChanges({ ...applied, institution: "https://openalex.org/I1" }, applied),
    true,
  );
  assert.equal(hasPaperSearchChanges({ ...applied, sort: "citations_asc" }, applied), true);
});
