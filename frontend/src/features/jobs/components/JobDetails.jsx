import { useEffect, useRef } from "react";
import { Bookmark, BookmarkCheck, ExternalLink, Send, Target, X } from "lucide-react";
import { deadlineLabel, EMPLOYMENT_LABELS, experienceLabel, postedLabel, salaryLabel, WORK_MODE_LABELS } from "../services/job-view.js";
import { CompanyMark, MatchBadge, SkillPills } from "./JobShared.jsx";

const STATUS_TEXT = { strong: "Strong", partial: "Partial", weak: "Weak", unknown: "Not stated" };

function Fact({ label, value }) {
  if (!value) return null;
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}

/** Full listing + AI compatibility analysis in a modal dialog. */
export function JobDetails({ job, savedItem, onClose, onSave, onApply, onTailor, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.open && dialog.close();
  }, []);
  const match = job.match;
  const salary = salaryLabel(job);
  const isSaved = Boolean(savedItem);
  const applied = savedItem && savedItem.status !== "saved";

  return (
    <dialog ref={ref} className="jd-dialog" aria-labelledby="jd-dialog-title" onClose={onClose} onClick={(event) => { if (event.target === ref.current) ref.current.close(); }}>
      <div className="jd-dialog-body">
        <header className="jd-dialog-head">
          <CompanyMark job={job} size={52} />
          <div>
            <h2 id="jd-dialog-title">{job.title}</h2>
            <p className="rs-muted">{job.company} · {job.location || "Location not stated"}</p>
          </div>
          <button type="button" className="jd-icon-button" onClick={() => ref.current?.close()} aria-label="Close job details"><X size={18} aria-hidden="true" /></button>
        </header>

        <dl className="jd-facts">
          <Fact label="Salary" value={salary || "Not disclosed by the source"} />
          <Fact label="Experience" value={experienceLabel(job) || "Not stated"} />
          <Fact label="Employment type" value={EMPLOYMENT_LABELS[job.employmentType] || "Not stated"} />
          <Fact label="Work mode" value={WORK_MODE_LABELS[job.workMode] || "Not stated"} />
          <Fact label="Posted" value={postedLabel(job) || "Date not provided"} />
          <Fact label="Deadline" value={deadlineLabel(job)} />
          <Fact label="Source" value={[job.sourceLabel, ...(job.alsoOn || [])].join(", ")} />
          <Fact label="Category" value={job.category} />
        </dl>

        <div className="rs-actions">
          <button type="button" className="primary-button" onClick={() => onApply(job)}><Send size={15} aria-hidden="true" />{applied ? "Open application page" : "Apply now"}</button>
          <button type="button" className="secondary-button" onClick={() => onSave(job)} disabled={busy || isSaved} aria-pressed={isSaved}>
            {isSaved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}{isSaved ? (applied ? `Tracked: ${savedItem.status}` : "Saved") : "Save job"}
          </button>
          <button type="button" className="secondary-button" onClick={() => onTailor(job)}><Target size={15} aria-hidden="true" />Tailor my resume</button>
          <a className="secondary-button" href={job.url} target="_blank" rel="noopener noreferrer">Original listing <ExternalLink size={14} aria-hidden="true" /><span className="rs-sr">(opens in a new tab)</span></a>
        </div>

        {match && (
          <section className="jd-analysis" aria-labelledby="jd-analysis-title">
            <div className="jd-analysis-head">
              <h3 id="jd-analysis-title">AI compatibility analysis</h3>
              <MatchBadge match={match} large />
            </div>
            <p>{match.summary}</p>
            {match.confidence === "low" && <p className="rs-muted">This listing has little detail, so the score is a rough estimate.</p>}
            <ul className="jd-criteria">
              {match.criteria.map((item) => (
                <li key={item.id}>
                  <div className="jd-criterion-top">
                    <span>{item.label} <small className="rs-muted">({Math.round(item.weight)}%)</small></span>
                    <span className={`jd-status jd-status--${item.status}`}>{STATUS_TEXT[item.status]}</span>
                  </div>
                  <div className="jd-bar" aria-hidden="true"><span style={{ width: `${item.value === null ? 0 : Math.round(item.value * 100)}%` }} /></div>
                  <small>{item.detail}</small>
                </li>
              ))}
            </ul>
            <div className="jd-skill-groups">
              {match.matchedSkills.length > 0 && <div><h4>Matched skills</h4><SkillPills items={match.matchedSkills} tone="match" max={30} label="Matched skills" /></div>}
              {match.relatedSkills?.length > 0 && <div><h4>Related skills</h4><SkillPills items={match.relatedSkills} tone="related" max={20} label="Related skills" /></div>}
              {match.missingSkills.length > 0 && <div><h4>Missing skills</h4><SkillPills items={match.missingSkills} tone="missing" max={30} label="Missing skills" /></div>}
            </div>
            {match.reasons.length > 0 && <><h4>Why it's recommended</h4><ul className="jd-list">{match.reasons.map((item) => <li key={item}>{item}</li>)}</ul></>}
            {match.concerns.length > 0 && <><h4>Things to check</h4><ul className="jd-list jd-list--concerns">{match.concerns.map((item) => <li key={item}>{item}</li>)}</ul></>}
            <p className="rs-fineprint">The score compares your confirmed profile with the text of this listing. It is not a prediction of being shortlisted.</p>
          </section>
        )}

        <section aria-labelledby="jd-description-title">
          <h3 id="jd-description-title">Job description</h3>
          {job.description
            ? <div className="jd-description">{job.description}</div>
            : <p className="rs-muted">The source didn't include a description. Open the original listing for responsibilities and requirements.</p>}
          {job.source === "adzuna" && <p className="rs-fineprint">Adzuna shares a shortened description. The original listing has the full responsibilities and qualifications.</p>}
        </section>

        <section aria-labelledby="jd-company-title">
          <h3 id="jd-company-title">Company</h3>
          <p>{job.company}</p>
          <p className="rs-muted">The source doesn't share company details. Check the original listing and the company's own website before applying, and never pay to apply.</p>
        </section>
      </div>
    </dialog>
  );
}
