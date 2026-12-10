import assert from "node:assert/strict";
import { test } from "node:test";
import { savedPaperFeedback } from "./savedPaperFeedback.js";

test("saving only a reading status does not claim that a note was saved", () => {
  assert.equal(
    savedPaperFeedback(
      { notes: "", readingStatus: "unread" },
      { notes: "", readingStatus: "reading" },
    ),
    "Reading status saved as Reading. No note has been added.",
  );
  assert.equal(
    savedPaperFeedback(
      { notes: "Existing note", readingStatus: "unread" },
      { notes: "Existing note", readingStatus: "read" },
    ),
    "Reading status saved as Read. Your saved note is unchanged.",
  );
});

test("feedback distinguishes a saved note, cleared note and combined update", () => {
  const previous = { notes: "", readingStatus: "reading" };
  assert.equal(
    savedPaperFeedback(previous, { ...previous, notes: "Read the methods" }),
    "Note saved.",
  );
  assert.equal(
    savedPaperFeedback(previous, { notes: "Read the methods", readingStatus: "read" }),
    "Reading status saved as Read. Note saved.",
  );
  assert.equal(savedPaperFeedback({ ...previous, notes: "Old note" }, previous), "Note cleared.");
});
