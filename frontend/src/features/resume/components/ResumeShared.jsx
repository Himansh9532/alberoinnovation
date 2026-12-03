import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, FileUp, Info, LoaderCircle, XCircle } from "lucide-react";
import { validateResumeText } from "../../../../../shared/resume-validation.js";
import { scoreBand } from "../../../../../shared/ats/ats-engine.js";
import { extractResumeFile } from "../services/resume-extract.js";

export function Message({ tone = "info", children, role }) {
  const Icon = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info }[tone];
  return <p className={`rs-msg rs-msg--${tone}`} role={role || (tone === "error" ? "alert" : "status")}><Icon size={16} aria-hidden="true" /><span>{children}</span></p>;
}

/** A friendly API error ({ message, action }) with the right next step. */
export function ApiError({ error }) {
  if (!error) return null;
  return (
    <Message tone="error">
      {error.message}
      {error.action === "upgrade" && <> <Link to="/pricing">See plans</Link></>}
    </Message>
  );
}

export function AiNotice({ enabled }) {
  if (enabled) return null;
  return <Message tone="info">AI features need an account signed in with Google or Microsoft. Your demo account can use every non-AI tool on this page.</Message>;
}

const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

/** Upload a resume file; text is extracted in this browser and validated before it is used. */
export function ResumeUpload({ onLoaded, hasResume = false, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file) => {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      const { text, meta } = await extractResumeFile(file);
      const validation = validateResumeText(text);
      if (!validation.valid) throw new Error(validation.error);
      onLoaded(text, meta, file.name);
    } catch (readError) {
      setError(readError.message || "That file couldn't be read. Try a PDF or DOCX.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`rs-upload${compact ? " rs-upload--compact" : ""}${dragging ? " is-dragging" : ""}`}>
      <label
        className="rs-upload-drop"
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); void handleFile(event.dataTransfer.files?.[0]); }}
      >
        <input type="file" accept={ACCEPT} disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void handleFile(file); }} />
        <span className="rs-upload-icon" aria-hidden="true">{busy ? <LoaderCircle size={20} className="rs-spin" /> : <FileUp size={20} />}</span>
        <span className="rs-upload-copy">
          <strong>{busy ? "Reading your resume…" : hasResume ? "Replace resume" : "Upload your resume"}</strong>
          <small>{busy ? "Text is extracted on this device." : "PDF, DOCX or TXT · up to 8 MB · drag and drop or browse"}</small>
        </span>
      </label>
      {error && <Message tone="error">{error}</Message>}
    </div>
  );
}

export function ScoreRing({ score, label, size = 132 }) {
  const band = scoreBand(score);
  const circumference = 2 * Math.PI * 52;
  return (
    <div className={`rs-ring rs-ring--${band}`} style={{ width: size, height: size }} role="img" aria-label={`${label}: ${score} out of 100`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" className="rs-ring-track" />
        <circle cx="60" cy="60" r="52" className="rs-ring-value" strokeDasharray={`${(circumference * score) / 100} ${circumference}`} transform="rotate(-90 60 60)" />
      </svg>
      <span><strong>{score}</strong><small>/ 100</small></span>
    </div>
  );
}

const PRIORITY_LABEL = { critical: "Fix first", high: "High", medium: "Medium", low: "Polish" };
const TIER_LABEL = { required: "Required", important: "Important", preferred: "Nice to have" };

function Breakdown({ items }) {
  return (
    <div className="rs-breakdown">
      {items.map((item) => (
        <div className="rs-breakdown-row" key={item.id}>
          <div><span>{item.label}</span><strong>{item.score}<small> / {item.max}</small></strong></div>
          <span className="rs-bar" role="progressbar" aria-label={item.label} aria-valuemin={0} aria-valuemax={item.max} aria-valuenow={item.score}><i style={{ width: `${(item.score / item.max) * 100}%` }} /></span>
          <small>{item.detail}</small>
        </div>
      ))}
    </div>
  );
}

export function Recommendations({ items, limit = 6 }) {
  const [showAll, setShowAll] = useState(false);
  if (!items?.length) return <Message tone="success">No issues found. Re-check after every edit.</Message>;
  const visible = showAll ? items : items.slice(0, limit);
  return (
    <>
      <ol className="rs-recs">
        {visible.map((item, index) => (
          <li key={`${item.title}-${index}`}>
            <span className={`rs-badge rs-badge--${item.priority}`}>{PRIORITY_LABEL[item.priority] || item.priority}</span>
            <div><strong>{item.title}</strong><p>{item.detail}</p></div>
          </li>
        ))}
      </ol>
      {items.length > limit && <button type="button" className="rs-link-button" onClick={() => setShowAll((value) => !value)}>{showAll ? "Show fewer" : `Show all ${items.length} suggestions`}</button>}
    </>
  );
}

function KeywordGroup({ title, items, tone, render }) {
  if (!items.length) return null;
  return (
    <div className={`rs-kw-group rs-kw-group--${tone}`}>
      <h4>{title} <small>{items.length}</small></h4>
      <ul>{items.map((item) => <li key={item.term}>{render ? render(item) : item.term}{item.tier && TIER_LABEL[item.tier] && <small>{TIER_LABEL[item.tier]}</small>}</li>)}</ul>
    </div>
  );
}

/** Renders an analyzeAts() result. */
export function AtsReport({ result, title }) {
  const hard = result.keywords?.hard || [];
  return (
    <div className="rs-report">
      <div className="rs-report-head">
        <ScoreRing score={result.score} label={title} />
        <div>
          <span className="rs-eyebrow">{title}</span>
          <h3>{result.verdict.label}</h3>
          <p>{result.verdict.summary}</p>
          {result.job?.title && <p className="rs-muted">Role detected: <strong>{result.job.title}</strong>{result.job.minYears ? ` · asks for ${result.job.minYears}+ years` : result.job.fresherFriendly ? " · open to freshers" : ""}</p>}
        </div>
      </div>

      {result.knockouts?.length > 0 && (
        <div className="rs-knockouts">
          <h4><AlertTriangle size={16} aria-hidden="true" /> Possible automatic rejections</h4>
          <ul>{result.knockouts.map((item) => <li key={item.id}><strong>{item.title}</strong> — {item.detail}</li>)}</ul>
        </div>
      )}

      <details className="rs-details" open={!result.hasJobDescription}>
        <summary>How this score is calculated</summary>
        <Breakdown items={result.breakdown} />
      </details>

      {result.hasJobDescription && (
        <div className="rs-keywords">
          <KeywordGroup title="Missing skills" tone="missing" items={hard.filter((item) => item.status === "missing")} />
          <KeywordGroup title="Related, not exact" tone="related" items={hard.filter((item) => item.status === "related")} render={(item) => `${item.term} (you have ${item.relatedTo.join(", ")})`} />
          <KeywordGroup title="Matched skills" tone="matched" items={hard.filter((item) => item.status === "matched")} />
          <KeywordGroup title="Soft skills to show" tone="related" items={(result.keywords.soft || []).filter((item) => item.status !== "matched")} />
          <KeywordGroup title="Other JD terms not in your resume" tone="other" items={(result.keywords.other || []).filter((item) => item.status === "missing").slice(0, 12)} />
        </div>
      )}

      <h4 className="rs-subhead">What to fix</h4>
      <Recommendations items={result.recommendations} />
      <p className="rs-fineprint">An estimate of how applicant tracking systems parse and keyword-match your resume. Employers' systems differ and do not publish their rules; this is not a hiring prediction.</p>
    </div>
  );
}
