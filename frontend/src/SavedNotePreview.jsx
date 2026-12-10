import PropTypes from "prop-types";
import "./SavedNotePreview.css";

export default function SavedNotePreview({ notes }) {
  return (
    <p className="saved-notes-preview">
      <strong>Saved note:</strong>{" "}
      {notes.trim()
        ? `${notes.slice(0, 180)}${notes.length > 180 ? "…" : ""}`
        : "No note has been added."}
    </p>
  );
}

SavedNotePreview.propTypes = { notes: PropTypes.string.isRequired };
