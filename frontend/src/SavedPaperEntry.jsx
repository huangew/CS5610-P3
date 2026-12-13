import PropTypes from "prop-types";
import { savedPaperEntry } from "./propTypes.js";
import { readingStatuses } from "./savedPaperRequest.js";
import SavedPaperEditor from "./SavedPaperEditor.jsx";
import SavedNotePreview from "./SavedNotePreview.jsx";
import "./SavedPaperEntry.css";

const savedDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const publicationDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export default function SavedPaperEntry({ item, onOpen, onChange, onRemove, onReload, onEdit }) {
  const paper = item.paper;
  return (
    <article className="saved-paper-entry">
      <h2>
        {paper ? (
          <button
            className="saved-paper-title"
            type="button"
            aria-haspopup="dialog"
            onClick={() => onOpen(paper)}
          >
            {paper.title}
          </button>
        ) : (
          "Paper no longer available in the index"
        )}
      </h2>
      {paper?.authors?.length > 0 && (
        <p>
          {paper.authors
            .slice(0, 3)
            .map(({ name }) => name)
            .join(", ")}
          {paper.authors.length > 3 ? ", et al." : ""}
        </p>
      )}
      <p className="saved-paper-meta">
        Saved {savedDate.format(new Date(item.createdAt))}
        {paper?.publicationDate && (
          <> · Published {publicationDate.format(new Date(paper.publicationDate))}</>
        )}
        {paper && <> · {new Intl.NumberFormat("en").format(paper.citedByCount ?? 0)} citations</>}
      </p>
      <SavedNotePreview notes={item.notes} />
      <details className="saved-entry-notes">
        <summary>Notes and reading status · {readingStatuses[item.readingStatus]}</summary>
        <SavedPaperEditor
          key={item.revision}
          savedPaper={item}
          onChange={onChange}
          onRemove={onRemove}
          onReload={onReload}
          onEdit={onEdit}
        />
      </details>
    </article>
  );
}

SavedPaperEntry.propTypes = {
  item: savedPaperEntry.isRequired,
  onOpen: PropTypes.func.isRequired,
  onChange: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
  onReload: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
};
