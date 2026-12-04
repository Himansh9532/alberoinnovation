import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { companyInitials } from "../services/job-view.js";

/** Company logo when the source provides one, otherwise initials. Never a guessed logo. */
export function CompanyMark({ job, size = 44 }) {
  const [failed, setFailed] = useState(false);
  if (job.companyLogo && !failed) {
    return <img className="jd-logo" src={job.companyLogo} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
  }
  return <span className="jd-logo jd-logo--initials" style={{ width: size, height: size }} aria-hidden="true">{companyInitials(job.company)}</span>;
}

export function MatchBadge({ match, large = false }) {
  if (!match) return null;
  return (
    <span className={`jd-match jd-match--${match.band}${large ? " jd-match--large" : ""}`} title={match.confidence === "low" ? "Low confidence — the listing has little detail" : match.label}>
      <strong>{match.score}%</strong>
      <span>{match.label}</span>
    </span>
  );
}

export function SkillPills({ items, tone, max = 8, label }) {
  if (!items?.length) return null;
  const shown = items.slice(0, max);
  return (
    <ul className={`jd-pills jd-pills--${tone}`} aria-label={label}>
      {shown.map((item) => <li key={typeof item === "string" ? item : item.term}>{typeof item === "string" ? item : `${item.term} (via ${item.via})`}</li>)}
      {items.length > max && <li className="jd-pills-more">+{items.length - max} more</li>}
    </ul>
  );
}

/**
 * Editable list of short values (skills, titles, industries).
 * `suggestions` are one-click additions that are never applied automatically.
 */
export function ChipEditor({ label, hint, values, onChange, suggestions = [], max = 30, placeholder = "Type and press Enter", maxLength = 60 }) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const lower = new Set(values.map((value) => value.toLowerCase()));
  const add = (value) => {
    const clean = value.replace(/\s+/g, " ").trim().slice(0, maxLength);
    if (!clean || lower.has(clean.toLowerCase()) || values.length >= max) return;
    onChange([...values, clean]);
  };
  const open = suggestions.filter((item) => !lower.has(item.toLowerCase()));
  return (
    <div className="rs-field jd-chip-field">
      <span id={`${id}-label`}>{label}{hint && <small> — {hint}</small>}</span>
      {values.length > 0 && (
        <ul className="jd-chips" aria-labelledby={`${id}-label`}>
          {values.map((value) => (
            <li key={value}>
              {value}
              <button type="button" onClick={() => onChange(values.filter((item) => item !== value))} aria-label={`Remove ${value}`}><X size={13} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
      {values.length < max && (
        <div className="jd-chip-input">
          <input
            id={id}
            value={draft}
            maxLength={maxLength}
            placeholder={placeholder}
            aria-labelledby={`${id}-label`}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault();
                add(draft);
                setDraft("");
              }
            }}
          />
          <button type="button" className="secondary-button" onClick={() => { add(draft); setDraft(""); }} disabled={!draft.trim()}><Plus size={14} aria-hidden="true" />Add</button>
        </div>
      )}
      {open.length > 0 && (
        <div className="jd-suggestions">
          <small>Suggestions:</small>
          {open.slice(0, 12).map((item) => <button key={item} type="button" className="jd-suggestion" onClick={() => add(item)}><Plus size={12} aria-hidden="true" />{item}</button>)}
        </div>
      )}
    </div>
  );
}
