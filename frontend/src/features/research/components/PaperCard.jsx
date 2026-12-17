import { memo, useState } from "react";
import { BookmarkCheck, BookmarkPlus, Download, ExternalLink, MoreHorizontal, Quote, Sparkles } from "lucide-react";
import { getScholarSearchUrl, getWorkTypeLabel } from "../services/research-search.js";
import { bareDoi } from "../services/citations.js";
import CitePanel from "./CitePanel.jsx";
import PaperAssistant from "./PaperAssistant.jsx";

function formatAuthors(authors) {
  if (!authors.length) return "Authors not listed";
  return `${authors.slice(0, 4).join(", ")}${authors.length > 4 ? ` + ${authors.length - 4} more` : ""}`;
}

/** One search result. Memoised so typing elsewhere on the page does not re-render every card. */
function PaperCard({ paper, isSaved, onSave, aiAccess, onUsage }) {
  const [panel, setPanel] = useState("");
  const [expanded, setExpanded] = useState(false);
  const longAbstract = paper.abstract.length > 320;
  const togglePanel = (name) => setPanel((current) => (current === name ? "" : name));
  const aiLocked = aiAccess.state === "locked";

  return (
    <article className="rp-card">
      <h3>
        {paper.sourceUnavailable
          ? paper.title
          : <a href={paper.sourceUrl} target="_blank" rel="noreferrer">{paper.title}</a>}
      </h3>
      <p className="rp-card-meta">
        <span>{paper.year || "Year n/a"}</span>
        <span>{getWorkTypeLabel(paper.type)}</span>
        <span>{paper.citations.toLocaleString("en-IN")} citations</span>
        {paper.isOpenAccess && <span className="rp-badge">Open access</span>}
        {paper.pdfUrl && <span className="rp-badge">PDF</span>}
      </p>
      <p className="rp-card-authors">{formatAuthors(paper.authors)}</p>
      <p className="rp-muted">
        {paper.journal || "Source not listed"}
        {paper.doi && `, DOI ${bareDoi(paper.doi)}`}
      </p>
      {paper.abstract ? (
        <>
          <p className={`rp-abstract${expanded ? " is-expanded" : ""}`} id={`rp-abstract-${paper.id}`}>{paper.abstract}</p>
          {longAbstract && (
            <button type="button" className="rp-link-button" aria-expanded={expanded} aria-controls={`rp-abstract-${paper.id}`} onClick={() => setExpanded((value) => !value)}>
              {expanded ? "Show less" : "Show more"}
            </button>
          )}
        </>
      ) : <p className="rp-muted">No abstract available.</p>}
      {paper.sourceUnavailable && <p className="rp-muted">This repository record was removed. Use “Other versions” to find another copy.</p>}

      <div className="rp-actions">
        <button type="button" className={isSaved ? "rp-action is-done" : "rp-action"} onClick={() => onSave(paper)} disabled={isSaved}>
          {isSaved ? <BookmarkCheck size={15} aria-hidden="true" /> : <BookmarkPlus size={15} aria-hidden="true" />}
          {isSaved ? "Saved" : "Save"}
        </button>
        <button type="button" className="rp-action" aria-expanded={panel === "cite"} onClick={() => togglePanel("cite")}>
          <Quote size={15} aria-hidden="true" /> Cite
        </button>
        <button type="button" className="rp-action" aria-expanded={panel === "ai"} onClick={() => togglePanel("ai")}>
          <Sparkles size={15} aria-hidden="true" /> AI summary{aiLocked && <span className="rp-tag">Plus</span>}
        </button>
        {!paper.sourceUnavailable && (
          <a className="rp-action" href={paper.sourceUrl} target="_blank" rel="noreferrer">
            Source <ExternalLink size={14} aria-hidden="true" /><span className="rp-sr-only"> (opens in a new tab)</span>
          </a>
        )}
        {paper.pdfUrl && (
          <a className="rp-action" href={paper.pdfUrl} target="_blank" rel="noreferrer">
            <Download size={15} aria-hidden="true" /> PDF<span className="rp-sr-only"> (opens in a new tab)</span>
          </a>
        )}
        <details className="rp-menu">
          <summary className="rp-action" aria-label="More options"><MoreHorizontal size={16} aria-hidden="true" /></summary>
          <div className="rp-menu-list">
            <a href={getScholarSearchUrl(paper.title)} target="_blank" rel="noreferrer">
              Find other versions <ExternalLink size={14} aria-hidden="true" />
            </a>
            <p className="rp-muted">Repository links can go stale. Another version may still be available.</p>
          </div>
        </details>
      </div>
      {panel === "cite" && <CitePanel paper={paper} />}
      {panel === "ai" && <PaperAssistant paper={paper} access={aiAccess} onUsage={onUsage} />}
    </article>
  );
}

export default memo(PaperCard);
