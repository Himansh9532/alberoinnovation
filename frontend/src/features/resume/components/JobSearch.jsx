import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ExternalLink, MapPin, Search, Target } from "lucide-react";
import { analyzeAts } from "../../../../../shared/ats/ats-engine.js";
import { validateResumeText } from "../../../../../shared/resume-validation.js";
import { rankRoles } from "../services/career-match.js";
import { friendlyApiError } from "../services/ai-client.js";
import { searchIndiaJobs } from "../services/job-feeds.js";
import { formatPostedDate, formatSalary, INDIAN_CITIES, isFresherFriendly, matchesCity, skillsInCommon } from "../services/job-filters.js";
import { ApiError, Message } from "./ResumeShared.jsx";

export function JobSearch({ store }) {
  const { resumeText, extraction, target, cloudEnabled } = store;
  const navigate = useNavigate();
  const resumeSkills = useMemo(() => {
    if (!resumeText || !validateResumeText(resumeText).valid) return [];
    try {
      return analyzeAts({ resumeText, meta: extraction }).resume.skills.filter((skill) => skill.category !== "soft").map((skill) => skill.term);
    } catch {
      return [];
    }
  }, [resumeText, extraction]);
  const [searchParams] = useSearchParams();
  const roles = useMemo(() => rankRoles(resumeText, 4).map(({ role }) => role.title), [resumeText]);
  const [typed, setWhat] = useState(() => searchParams.get("q")?.slice(0, 100) || target.targetRole || null);
  const what = typed ?? roles[0] ?? "";
  const [city, setCity] = useState("");
  const [fresherOnly, setFresherOnly] = useState(target.level === "fresher" || target.level === "0-2");
  const [state, setState] = useState({ loading: false, error: null, jobs: [], page: 0, hasMore: false, total: 0, searched: false });

  const run = async (page = 1) => {
    if (!what.trim()) {
      setState((current) => ({ ...current, error: { message: "Enter a role or skill to search for, e.g. “Data Analyst” or “React”." } }));
      return;
    }
    setState((current) => ({ ...current, loading: true, error: null, ...(page === 1 ? { jobs: [] } : {}) }));
    try {
      const result = await searchIndiaJobs({ what, where: city, page, fresher: fresherOnly });
      setState((current) => {
        const seen = new Set(page === 1 ? [] : current.jobs.map((job) => job.id));
        return { loading: false, error: null, jobs: [...(page === 1 ? [] : current.jobs), ...result.jobs.filter((job) => !seen.has(job.id))], page, hasMore: result.hasMore, total: result.total, searched: true };
      });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, searched: true, error: friendlyApiError(error, "Live listings could not be loaded right now. Please try again later.") }));
    }
  };

  const visible = useMemo(() => state.jobs
    .filter((job) => matchesCity(job, city))
    .filter((job) => !fresherOnly || isFresherFriendly(job))
    .map((job) => ({ ...job, common: skillsInCommon(job, resumeSkills), posted: formatPostedDate(job.date), salary: formatSalary(job) })), [state.jobs, city, fresherOnly, resumeSkills]);

  const tailor = (job) => navigate("/resume/match-tailor", { state: { tailorJob: { title: job.title, company: job.company, location: job.location, description: job.description, url: job.url } } });

  return (
    <>
      <header className="rs-page-head">
        <div>
          <h1>Search jobs</h1>
          <p>Live listings in India. Open any of them in Prepare for a Job to see your match, tailor your resume and rehearse the interview.</p>
        </div>
      </header>

      <section className="rs-card" aria-label="Search jobs">
        <form className="rs-job-form" onSubmit={(event) => { event.preventDefault(); void run(1); }}>
          <label className="rs-field">
            <span>Role or skills</span>
            <input value={what} maxLength={100} onChange={(event) => setWhat(event.target.value)} placeholder="e.g. Data Analyst, React developer" />
          </label>
          <label className="rs-field">
            <span>City</span>
            <select value={city} onChange={(event) => setCity(event.target.value)}>
              <option value="">Anywhere in India</option>
              <option value="Remote">Remote</option>
              {INDIAN_CITIES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="rs-check">
            <input type="checkbox" checked={fresherOnly} onChange={(event) => setFresherOnly(event.target.checked)} />
            <span>Freshers / 0 to 1 year only</span>
          </label>
          <button type="submit" className="primary-button" disabled={!cloudEnabled || state.loading}><Search size={16} aria-hidden="true" />{state.loading && state.page <= 1 ? "Searching…" : "Search jobs"}</button>
        </form>
        {roles.length > 0 && (
          <div className="rs-actions" role="group" aria-label="Roles close to your resume">
            <span className="rs-muted">Close to your resume:</span>
            {roles.map((title) => <button key={title} type="button" className="rs-link-button" aria-pressed={what === title} onClick={() => setWhat(title)}>{title}</button>)}
          </div>
        )}
        {cloudEnabled && <p className="rs-muted">Want listings picked for you? <Link to="/jobs">Jobs matched for you</Link> scores several sources against your profile.</p>}
        {!cloudEnabled && <Message tone="info">Live job search needs an account signed in with Google or Microsoft. Your demo account can still tailor a resume to any job description you paste.</Message>}
        {resumeSkills.length > 0 && <p className="rs-muted">Listings show which of your {resumeSkills.length} resume skills they mention.</p>}
        <ApiError error={state.error} />
      </section>

      {state.searched && !state.error && (
        <section aria-label="Job listings">
          <p className="rs-muted rs-results-count">{visible.length ? `Showing ${visible.length} listing${visible.length === 1 ? "" : "s"}${state.total ? ` of about ${state.total.toLocaleString("en-IN")} found` : ""}.` : ""}</p>
          {!visible.length && !state.loading && <Message tone="info">No listings matched. Try a broader role (e.g. “Analyst”), another city, or turn off the fresher filter.</Message>}
          <ul className="rs-jobs">
            {visible.map((job) => (
              <li key={job.id} className="rs-job">
                <div className="rs-job-top">
                  <div>
                    <h3>{job.title}</h3>
                    <p>{job.company}, <MapPin size={13} aria-hidden="true" /> {job.location}{job.remote ? ", Remote" : ""}</p>
                  </div>
                  {job.posted && <span className="rs-muted">{job.posted}</span>}
                </div>
                {(job.salary || job.jobType) && <p className="rs-muted">{[job.salary, job.jobType].filter(Boolean).join(", ")}</p>}
                <p className="rs-job-desc">{job.description ? `${job.description.slice(0, 280)}${job.description.length > 280 ? "…" : ""}` : "No description in the feed. Open the listing for details."}</p>
                {job.common.length > 0 && <p className="rs-job-common"><strong>Your skills it mentions:</strong> {job.common.join(", ")}</p>}
                <div className="rs-actions">
                  <button type="button" className="primary-button" onClick={() => tailor(job)}><Target size={15} aria-hidden="true" />Prepare for this job</button>
                  <a className="secondary-button" href={job.url} target="_blank" rel="noopener noreferrer">View listing <ExternalLink size={14} aria-hidden="true" /><span className="rs-sr">(opens in a new tab)</span></a>
                </div>
              </li>
            ))}
          </ul>
          {state.hasMore && <button type="button" className="secondary-button rs-load-more" onClick={() => void run(state.page + 1)} disabled={state.loading}>{state.loading ? "Loading…" : "Load more listings"}</button>}
          <p className="rs-fineprint">Listings come from Adzuna India and may be incomplete or out of date. Always check eligibility and apply on the employer's own page and never pay to apply.</p>
        </section>
      )}
    </>
  );
}
