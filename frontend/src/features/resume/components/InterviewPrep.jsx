import { Link } from "react-router-dom";
import { AlertTriangle, MessagesSquare } from "lucide-react";
import { roleActionLinks } from "../../explorer/services/explorer-match.js";

const TIER_LABEL = { required: "Required", important: "Important", preferred: "Nice to have" };

function PrepList({ items }) {
  return (
    <ul className="rs-prep-list">
      {items.map((item) => (
        <li key={item.term}>
          <p className="rs-prep-term"><strong>{item.term}</strong>{TIER_LABEL[item.tier] && <small>{TIER_LABEL[item.tier]}</small>}</p>
          <div><p>{item.question}</p><p className="rs-muted">{item.advice}</p></div>
        </li>
      ))}
    </ul>
  );
}

/** Step 3 of "Prepare for a Job": what to revise and rehearse, then a mock interview for the same job. */
export function InterviewPrep({ prep, knockouts, role }) {
  return (
    <>
      <section className="rs-card rs-card--accent rs-prep-start" aria-labelledby="rs-prep-start-title">
        <div>
          <h2 id="rs-prep-start-title">Rehearse it out loud</h2>
          <p>A mock interview for {prep.title}, with questions written from this job description and your resume. You get a score and a model answer for each.</p>
        </div>
        <div className="rs-actions">
          <Link to="/interview/start?job=1" className="primary-button"><MessagesSquare size={16} aria-hidden="true" />Start a mock interview for this job</Link>
          {role && <Link to={roleActionLinks(role).assessment} className="secondary-button">Test your {role.interview.domain} basics</Link>}
        </div>
      </section>

      {knockouts.length > 0 && (
        <div className="rs-knockouts">
          <h4><AlertTriangle size={16} aria-hidden="true" /> Expect a question about these</h4>
          <ul>{knockouts.map((item) => <li key={item.id}><strong>{item.title}:</strong> {item.detail}</li>)}</ul>
        </div>
      )}

      {prep.strengths.length > 0 && (
        <section className="rs-card" aria-labelledby="rs-prep-strong">
          <h2 id="rs-prep-strong">Skills you can prove</h2>
          <p>The job asks for these and your resume has them, so expect to be questioned in detail.</p>
          <PrepList items={prep.strengths} />
        </section>
      )}

      {prep.gaps.length > 0 && (
        <section className="rs-card" aria-labelledby="rs-prep-gaps">
          <h2 id="rs-prep-gaps">Gaps to revise first</h2>
          <p>The job asks for these and your resume doesn't show them clearly.</p>
          <PrepList items={prep.gaps} />
        </section>
      )}

      <section className="rs-card" aria-labelledby="rs-prep-open">
        <div className="rs-two-col">
          <div>
            <h2 id="rs-prep-open">Openers to rehearse</h2>
            <ul className="rs-checklist">{prep.opening.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
          <div>
            <h2>Questions to ask them</h2>
            <ul className="rs-checklist">{prep.closing.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        </div>
      </section>
      <p className="rs-fineprint">Built in your browser from the job description and your resume. Interviewers may ask other things, so use it as a starting point.</p>
    </>
  );
}
