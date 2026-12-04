import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, BookmarkCheck, Briefcase, Clock, MapPin, RefreshCw, Search, Send, SlidersHorizontal } from "lucide-react";
import { locationLabel } from "../../../../../shared/jobs/locations.js";
import { ApiError, Message } from "../../resume/components/ResumeShared.jsx";
import {
  DATE_WINDOWS,
  deadlineLabel,
  deriveFacets,
  EMPLOYMENT_LABELS,
  EMPTY_FILTERS,
  EXPERIENCE_FILTERS,
  experienceLabel,
  filterJobs,
  MATCH_FLOORS,
  postedLabel,
  relativeTime,
  SALARY_FLOORS,
  salaryLabel,
  sortJobs,
  SORTS,
  WORK_MODE_LABELS,
} from "../services/job-view.js";
import { CompanyMark, MatchBadge, SkillPills } from "./JobShared.jsx";

const PAGE_SIZE = 20;

function Select({ label, value, onChange, options }) {
  return (
    <label className="rs-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}
      </select>
    </label>
  );
}

function facetOptions(anyLabel, facet) {
  return [["", anyLabel], ...facet.map(({ value, total }) => [value, `${value} (${total})`])];
}

function JobCard({ job, savedItem, onOpen, onSave, onApply, busy }) {
  const salary = salaryLabel(job);
  const meta = [EMPLOYMENT_LABELS[job.employmentType], WORK_MODE_LABELS[job.workMode], experienceLabel(job)].filter(Boolean);
  const isSaved = Boolean(savedItem);
  return (
    <li className="jd-card">
      <div className="jd-card-top">
        <CompanyMark job={job} />
        <div className="jd-card-title">
          <h3><button type="button" className="jd-link-button" onClick={() => onOpen(job)}>{job.title}</button></h3>
          <p>{job.company}</p>
          <p className="jd-card-meta"><MapPin size={13} aria-hidden="true" />{job.location || "Location not stated"}{salary && <> · {salary}</>}</p>
        </div>
        <MatchBadge match={job.match} />
      </div>
      {meta.length > 0 && <p className="jd-tags">{meta.map((item) => <span key={item}>{item}</span>)}</p>}
      {job.match?.summary && <p className="jd-summary">{job.match.summary}</p>}
      <div className="jd-card-skills">
        <SkillPills items={job.match?.matchedSkills} tone="match" max={6} label="Matched skills" />
        <SkillPills items={job.match?.missingSkills} tone="missing" max={4} label="Missing skills" />
      </div>
      <div className="jd-card-foot">
        <p className="rs-muted">
          <Briefcase size={13} aria-hidden="true" /> {job.sourceLabel}{job.alsoOn?.length ? ` + ${job.alsoOn.join(", ")}` : ""}
          {postedLabel(job) && <> · <Clock size={13} aria-hidden="true" /> {postedLabel(job)}</>}
          {deadlineLabel(job) && <> · {deadlineLabel(job)}</>}
        </p>
        <div className="rs-actions">
          <button type="button" className="secondary-button" onClick={() => onOpen(job)}>View job</button>
          <button type="button" className="secondary-button" onClick={() => onSave(job)} disabled={busy || isSaved} aria-pressed={isSaved}>
            {isSaved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}{isSaved ? (savedItem.status === "saved" ? "Saved" : "Applied") : "Save"}
          </button>
          <button type="button" className="primary-button" onClick={() => onApply(job)}><Send size={15} aria-hidden="true" />Apply now</button>
        </div>
      </div>
    </li>
  );
}

export function DiscoverView({ workspace, onOpen, onSave, onApply, busyId }) {
  const { discovery, profileState, runDiscovery, savedByJobId } = workspace;
  const profile = profileState.profile;
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState("match");
  const [shown, setShown] = useState(PAGE_SIZE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const facets = useMemo(() => deriveFacets(discovery.jobs), [discovery.jobs]);
  const visible = useMemo(() => sortJobs(filterJobs(discovery.jobs, filters), sort), [discovery.jobs, filters, sort]);
  const setFilter = (key) => (value) => { setFilters((current) => ({ ...current, [key]: value })); setShown(PAGE_SIZE); };
  const activeFilters = Object.values(filters).filter(Boolean).length;

  if (profileState.loading) return <p className="rs-muted" role="status">Loading your job profile…</p>;
  if (!profile) {
    return (
      <section className="rs-card jd-empty">
        <h2>Start with your job profile</h2>
        <p>We read your resume to find your current designation, skills and experience, then you confirm or edit them. Matches are built from the profile you confirm.</p>
        <div className="rs-actions"><Link className="primary-button" to="/jobs/profile">Set up my job profile</Link></div>
      </section>
    );
  }

  const searching = [...(profile.targetTitles || []), profile.currentTitle].filter(Boolean);
  const places = (profile.preferences?.locations || []).map(locationLabel);

  return (
    <>
      <section className="rs-card jd-search-head" aria-label="Discovery settings">
        <div>
          <h2>Matching jobs for {[...new Set(searching)].slice(0, 3).join(", ")}</h2>
          <p className="rs-muted">{places.length ? `Preferred locations: ${places.join(", ")}.` : "No preferred locations set — showing jobs anywhere."} <Link to="/jobs/profile">Edit profile & preferences</Link></p>
        </div>
        <div className="rs-actions">
          <button type="button" className="primary-button" onClick={() => void runDiscovery()} disabled={discovery.loading}><Search size={16} aria-hidden="true" />{discovery.loading ? "Finding jobs…" : discovery.ran ? "Search again" : "Find matching jobs"}</button>
          {discovery.ran && <button type="button" className="secondary-button" onClick={() => void runDiscovery({ refresh: true })} disabled={discovery.loading} title="Fetch fresh listings from every source"><RefreshCw size={15} aria-hidden="true" />Refresh sources</button>}
        </div>
        <ApiError error={discovery.error?.action === "profile" ? null : discovery.error} />
        {discovery.error?.action === "profile" && <Message tone="info">{discovery.error.message} <Link to="/jobs/profile">Open job profile</Link></Message>}
      </section>

      {discovery.loading && !discovery.jobs.length && <p className="rs-muted" role="status">Searching every connected source and scoring each listing against your profile…</p>}

      {discovery.ran && !discovery.error && (
        <>
          <div className="jd-toolbar">
            <p className="rs-muted" role="status">
              {visible.length} of {discovery.jobs.length} matching listings{discovery.total > discovery.jobs.length ? ` (top ${discovery.jobs.length} of ${discovery.total} found)` : ""} · updated {relativeTime(discovery.fetchedAt)}
            </p>
            <div className="jd-toolbar-controls">
              <button type="button" className="secondary-button jd-filter-toggle" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-controls="jd-filters"><SlidersHorizontal size={15} aria-hidden="true" />Filters{activeFilters ? ` (${activeFilters})` : ""}</button>
              <Select label="Sort by" value={sort} onChange={setSort} options={SORTS} />
            </div>
          </div>

          <div className="jd-layout">
            <aside id="jd-filters" className={`rs-card jd-filters${filtersOpen ? " is-open" : ""}`} aria-label="Filter jobs">
              <label className="rs-field"><span>Designation or company</span><input value={filters.text} onChange={(event) => setFilter("text")(event.target.value)} placeholder="e.g. BI Analyst" /></label>
              <Select label="Location" value={filters.location} onChange={setFilter("location")} options={facetOptions("Any location", facets.locations)} />
              <Select label="Work mode" value={filters.workMode} onChange={setFilter("workMode")} options={[["", "Any work mode"], ...Object.entries(WORK_MODE_LABELS)]} />
              <Select label="Employment type" value={filters.employmentType} onChange={setFilter("employmentType")} options={[["", "Any type"], ...Object.entries(EMPLOYMENT_LABELS)]} />
              <Select label="Experience" value={filters.experience} onChange={setFilter("experience")} options={EXPERIENCE_FILTERS} />
              <Select label="Salary (stated)" value={filters.salaryMin} onChange={setFilter("salaryMin")} options={SALARY_FLOORS} />
              <Select label="Match score" value={filters.minMatch} onChange={setFilter("minMatch")} options={MATCH_FLOORS} />
              <Select label="Date posted" value={filters.posted} onChange={setFilter("posted")} options={DATE_WINDOWS} />
              {facets.companies.length > 1 && <Select label="Company" value={filters.company} onChange={setFilter("company")} options={facetOptions("Any company", facets.companies)} />}
              {facets.industries.length > 1 && <Select label="Industry / category" value={filters.industry} onChange={setFilter("industry")} options={facetOptions("Any industry", facets.industries)} />}
              {facets.sources.length > 1 && <Select label="Job source" value={filters.source} onChange={setFilter("source")} options={facetOptions("All sources", facets.sources)} />}
              {activeFilters > 0 && <button type="button" className="secondary-button" onClick={() => { setFilters(EMPTY_FILTERS); setShown(PAGE_SIZE); }}>Clear filters</button>}
              <p className="rs-fineprint">Filtering by salary, work mode, type or date hides listings that don't state it.</p>
            </aside>

            <section aria-label="Job listings" className="jd-results">
              {!visible.length && <Message tone="info">{discovery.jobs.length ? "No listings match these filters. Try clearing some." : "No listings found. Add more target designations or locations on your job profile, or enable more sources."}</Message>}
              <ul className="jd-cards">
                {visible.slice(0, shown).map((job) => (
                  <JobCard key={job.id} job={job} savedItem={savedByJobId.get(job.id)} onOpen={onOpen} onSave={onSave} onApply={onApply} busy={busyId === job.id} />
                ))}
              </ul>
              {visible.length > shown && <button type="button" className="secondary-button rs-load-more" onClick={() => setShown((count) => count + PAGE_SIZE)}>Show {Math.min(PAGE_SIZE, visible.length - shown)} more</button>}
            </section>
          </div>

          <details className="jd-source-report">
            <summary>Where these listings came from</summary>
            <ul>
              {discovery.sources.map((source) => (
                <li key={source.id}>
                  <strong>{source.label}</strong>: {source.status === "ok" ? `${source.count} listing${source.count === 1 ? "" : "s"}` : source.status === "error" ? `couldn't load (${source.error})` : source.status === "not-configured" ? "not set up on this server" : source.status === "disabled" ? "turned off in Connected Platforms" : source.error || source.status}
                </li>
              ))}
            </ul>
            <p className="rs-fineprint">Listings come from public job APIs and employers' career pages. Check every listing at the source, and never pay to apply. <Link to="/jobs/sources">Manage sources</Link></p>
          </details>
        </>
      )}
    </>
  );
}
