import assert from "node:assert/strict";
import { test } from "node:test";
import { publicationLink } from "./publicationLink.js";

test("publication links prefer the publisher address and fall back to a DOI", () => {
  assert.deepEqual(
    publicationLink({
      sourceUrl: "https://publisher.example/paper",
      doi: "https://doi.org/10.1234/test",
    }),
    {
      href: "https://publisher.example/paper",
      label: "View publication",
    },
  );
  assert.equal(
    publicationLink({ sourceUrl: null, doi: "https://doi.org/10.1234/test" }).href,
    "https://doi.org/10.1234/test",
  );
});

test("an OpenAlex source fallback is labeled as a record, and does not hide a DOI", () => {
  const openAlexId = "https://openalex.org/W1";
  assert.deepEqual(publicationLink({ sourceUrl: openAlexId, openAlexId }), {
    href: openAlexId,
    label: "View on OpenAlex",
  });
  assert.equal(
    publicationLink({ sourceUrl: openAlexId, doi: "https://doi.org/10.1234/test", openAlexId })
      .label,
    "View publication",
  );
});

test("invalid or non-web metadata cannot create an executable publication link", () => {
  for (const sourceUrl of [
    "javascript:alert(1)",
    "data:text/html,hello",
    "/relative",
    "",
    null,
    {},
  ]) {
    assert.equal(publicationLink({ sourceUrl, doi: "javascript:alert(2)" }), null);
    assert.equal(
      publicationLink({ sourceUrl, openAlexId: "https://openalex.org/W1" }).label,
      "View on OpenAlex",
    );
  }
});
