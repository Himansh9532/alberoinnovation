import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, FileText, Quote, Search, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { bareDoi, createCitationFile } from "../services/citations.js";
import { downloadFile, filterLibrary, READING_STATUSES, RESEARCH_LIBRARY_LIMIT } from "../services/research-library.js";
import { getScholarSearchUrl, isRemovedRepositoryRecord } from "../services/research-search.js";
import CitePanel from "./CitePanel.jsx";

const NOTE_SAVE_DELAY_MS = 500;

/** One saved paper. Notes are edited locally and saved after a pause or on blur. */
const LibraryItem = memo(function LibraryItem({ item, onUpdate, onRemove }) {
  const [notes, setNotes] = useState(item.notes);
  const [showCite, setShowCite] = useState(false);
  const timer = useRef(null);
  const latestNotes = useRef(item.notes);

  useEffect(() => () => {
    // Flush a pending save when the item unmounts (tab switch, filter change).
    if (timer.current) {
      clearTimeout(timer.current);
      onUpdate(item.id, { notes: latestNotes.current });
    }
  }, [item.id, onUpdate]);

  const flush = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    onUpdate(item.id, { notes: latestNotes.current });
  };

  const handleNotesChange = (event) => {
    const value = event.target.value;
    setNotes(value);
    latestNotes.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      onUpdate(item.id, { notes: latestNotes.current });
    }, NOTE_SAVE_DELAY_MS);
  };

  const removed = isRemovedRepositoryRecord(item);
  return (
    <article className="rp-card rp-library-item">
      <div>
        <h3>
          <a href={removed ? getScholarSearchUrl(item.title) : item.sourceUrl} target="_blank" rel="noreferrer">
            {item.title}
          </a>
        </h3>
        <p className="rp-card-authors">{item.authors.slice(0, 4).join(", ")}{item.authors.length > 4 ? ` + ${item.authors.length - 4} more` : ""}</p>
        <p className="rp-muted">
          {[item.journal, item.year || "", item.doi ? `DOI ${bareDoi(item.doi)}` : ""].filter(Boolean).join(", ")}
        </p>
        {removed && <p className="rp-muted">This repository record was removed. The title opens a search for other versions.</p>}
      </div>
      <div className="rp-library-controls">
        <label className="rp-field" htmlFor={`rp-status-${item.id}`}>
          <span>Reading status</span>
          <select id={`rp-status-${item.id}`} value={item.status} onChange={(event) => onUpdate(item.id, { status: event.target.value })}>
            {READING_STATUSES.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label className="rp-field rp-field-grow" htmlFor={`rp-notes-${item.id}`}>
          <span>Private notes</span>
          <textarea
            id={`rp-notes-${item.id}`}
            value={notes}
            maxLength={2000}
            onChange={handleNotesChange}
            onBlur={flush}
            placeholder="Key findings, methods, how it fits your project…"
            rows={2}
          />
        </label>
      </div>
      <div className="rp-actions">
        <button type="button" className="rp-action" aria-expanded={showCite} onClick={() => setShowCite((value) => !value)}>
          <Quote size={15} aria-hidden="true" /> Cite
        </button>
        {item.pdfUrl && (
          <a className="rp-action" href={item.pdfUrl} target="_blank" rel="noreferrer">PDF <ExternalLink size={14} aria-hidden="true" /></a>
        )}
        <button type="button" className="rp-action rp-action-danger" onClick={() => onRemove(item.id)}>
          <Trash2 size={15} aria-hidden="true" /> Remove
        </button>
      </div>
      {showCite && <CitePanel paper={item} />}
    </article>
  );
});

export default function LibraryPanel({ library, message, onUpdate, onRemove, onMessage }) {
  const [filterText, setFilterText] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const visible = useMemo(() => filterLibrary(library, filterText, statusFilter), [library, filterText, statusFilter]);

  const exportCitations = (format) => {
    const isRis = format === "ris";
    downloadFile(
      createCitationFile(library, format),
      `albero-research-library.${isRis ? "ris" : "bib"}`,
      `${isRis ? "application/x-research-info-systems" : "application/x-bibtex"};charset=utf-8`,
    );
    onMessage(`Exported ${library.length} citation${library.length === 1 ? "" : "s"} as ${isRis ? "RIS" : "BibTeX"}.`);
  };

  return (
    <div className="rp-panel-body">
      <div className="rp-toolbar">
        <p className="rp-muted">Saved in this browser only (up to {RESEARCH_LIBRARY_LIMIT} papers), not synced to your account.</p>
        <div className="rp-actions">
          <button type="button" className="secondary-button" onClick={() => exportCitations("bib")} disabled={!library.length}>
            <FileText size={16} aria-hidden="true" /> Export BibTeX
          </button>
          <button type="button" className="secondary-button" onClick={() => exportCitations("ris")} disabled={!library.length}>
            <FileText size={16} aria-hidden="true" /> Export RIS
          </button>
        </div>
      </div>
      {message && <p className="rp-status" role="status">{message}</p>}
      {library.length === 0 ? (
        <div className="rp-empty">
          <strong>Your library is empty.</strong>
          <p>Use <b>Save</b> on any search result to keep it here with a reading status and private notes.</p>
        </div>
      ) : (
        <>
          <div className="rp-filter-row">
            <label className="rp-field rp-field-grow" htmlFor="rp-library-filter">
              <span>Search your library</span>
              <span className="rp-input-icon">
                <Search size={16} aria-hidden="true" />
                <input id="rp-library-filter" type="search" value={filterText} onChange={(event) => setFilterText(event.target.value)} placeholder="Title, author, source or notes" />
              </span>
            </label>
            <label className="rp-field" htmlFor="rp-library-status">
              <span>Status</span>
              <select id="rp-library-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option>
                {READING_STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
          </div>
          <p className="rp-muted" aria-live="polite">Showing {visible.length} of {library.length} saved papers.</p>
          <div className="rp-list">
            {visible.map((item) => <LibraryItem key={item.id} item={item} onUpdate={onUpdate} onRemove={onRemove} />)}
          </div>
          <p className="rp-muted">Planning a project? <Link to="/research/maker">Add these papers to a research plan</Link>.</p>
        </>
      )}
    </div>
  );
}
