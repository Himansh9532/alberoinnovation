import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Send, Trash2 } from "lucide-react";
import { ApiError, Message } from "../../resume/components/ResumeShared.jsx";
import { friendlyApiError } from "../../resume/services/ai-client.js";
import { salaryLabel } from "../services/job-view.js";
import { CompanyMark } from "./JobShared.jsx";

export const STATUS_LABELS = {
  saved: "Saved",
  applied: "Applied",
  interviewing: "Interviewing",
  offer: "Offer",
  rejected: "Not selected",
  withdrawn: "Withdrawn",
};

const METHOD_LABELS = { external: "on the employer's or job board's site", direct: "through a connected platform", email: "by email" };

function dateText(ms) {
  return ms ? new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
}

function TrackedJob({ item, workspace, onOpen, onApply }) {
  const [note, setNote] = useState(item.note || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const job = { ...item.job, match: item.match ? { ...item.match, criteria: [], reasons: [], concerns: [], relatedSkills: [], requiredMissingSkills: [] } : null };

  const update = async (patch) => {
    setBusy(true);
    setError(null);
    try {
      await workspace.track(item.job, patch.status || item.status, patch);
    } catch (caught) {
      setError(friendlyApiError(caught, "That change could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await workspace.untrack(item.id);
    } catch (caught) {
      setError(friendlyApiError(caught, "That job could not be removed."));
      setBusy(false);
    }
  };

  return (
    <li className="jd-card jd-tracked">
      <div className="jd-card-top">
        <CompanyMark job={item.job} />
        <div className="jd-card-title">
          <h3><button type="button" className="jd-link-button" onClick={() => onOpen(job)}>{item.job.title}</button></h3>
          <p>{item.job.company}, {item.job.location || "Location not stated"}{salaryLabel(item.job) && `, ${salaryLabel(item.job)}`}</p>
          <p className="rs-muted">
            {item.match && `${item.match.score}% match when saved, `}
            Saved {dateText(item.savedAt)}
            {item.appliedAt && `, applied ${dateText(item.appliedAt)}${item.applicationMethod ? ` ${METHOD_LABELS[item.applicationMethod] || ""}` : ""}`}
          </p>
        </div>
        <label className="rs-field jd-status-select">
          <span>Status</span>
          <select value={item.status} disabled={busy} onChange={(event) => void update({ status: event.target.value })}>
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <label className="rs-field">
        <span>Notes <small>(private to you)</small></span>
        <textarea rows={2} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} onBlur={() => { if (note !== (item.note || "")) void update({ note }); }} placeholder="Recruiter name, interview date, follow-up…" />
      </label>
      <ApiError error={error} />
      <div className="rs-actions">
        {item.status === "saved" && <button type="button" className="primary-button" onClick={() => onApply(item.job)}><Send size={15} aria-hidden="true" />Apply now</button>}
        <a className="secondary-button" href={item.job.url} target="_blank" rel="noopener noreferrer">Original listing <ExternalLink size={14} aria-hidden="true" /><span className="rs-sr">(opens in a new tab)</span></a>
        <button type="button" className="secondary-button" onClick={() => void remove()} disabled={busy}><Trash2 size={15} aria-hidden="true" />Remove</button>
      </div>
    </li>
  );
}

export function TrackerView({ workspace, mode, onOpen, onApply }) {
  const { saved } = workspace;
  const items = saved.items.filter((item) => (mode === "saved" ? item.status === "saved" : item.status !== "saved"));
  if (saved.loading) return <p className="rs-muted" role="status">Loading your jobs…</p>;
  return (
    <section aria-label={mode === "saved" ? "Saved jobs" : "Applied jobs"}>
      <ApiError error={saved.error} />
      {!items.length && !saved.error && (
        <Message tone="info">
          {mode === "saved" ? "No saved jobs yet. Save listings from Jobs matched for you to compare them later." : "No applications tracked yet. When you apply to a job, mark it as applied to track it here."}
          {" "}<Link to="/jobs">See jobs matched for you</Link>
        </Message>
      )}
      {mode === "applied" && items.length > 0 && (
        <p className="rs-muted jd-counts">
          {Object.entries(STATUS_LABELS).filter(([status]) => status !== "saved").map(([status, label]) => `${label}: ${items.filter((item) => item.status === status).length}`).join(", ")}
        </p>
      )}
      <ul className="jd-cards">
        {items.map((item) => <TrackedJob key={item.id} item={item} workspace={workspace} onOpen={onOpen} onApply={onApply} />)}
      </ul>
    </section>
  );
}
