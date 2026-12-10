import { readingStatuses } from "./savedPaperRequest.js";

export function savedPaperFeedback(previous, saved) {
  const messages = [];
  const statusChanged = previous.readingStatus !== saved.readingStatus;
  if (statusChanged)
    messages.push(`Reading status saved as ${readingStatuses[saved.readingStatus]}.`);
  if (previous.notes !== saved.notes) {
    messages.push(saved.notes.trim() ? "Note saved." : "Note cleared.");
  } else if (statusChanged) {
    messages.push(saved.notes.trim() ? "Your saved note is unchanged." : "No note has been added.");
  }
  return messages.join(" ") || "Reading record saved.";
}
