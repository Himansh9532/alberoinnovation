import { useEffect, useMemo, useRef } from "react";
import { BriefcaseBusiness, Check, CircleDashed, ExternalLink, FileSearch, Mic, Search, Shuffle, ClipboardCheck } from "lucide-react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { domainCards } from "../../data/domains.js";
import { FIELDS, getField, getRole, getRolesForField } from "./career-data.js";
import { RESOURCES, RESOURCE_TYPES } from "./resources-data.js";
import { ACADEMY_COURSES } from "./academy-data.js";
import { buildRoadmap, filterResources, matchRoleSkills, recommendResources, roleActionLinks } from "./services/explorer-match.js";
import "./explorer.css";

const RESUME_TEXT_KEY = "skillai-resume-text";
const RESUME_PROFILE_KEY = "skillai-resume-profile";

function readStoredUser() {
  try {
    const session = JSON.parse(window.localStorage.getItem("skillai-auth") || "null");
    return session && typeof session === "object" ? session : null;
  } catch {
    return null;
  }
}

/** The signed-in user's saved resume text (same keys the Resume Hub writes). */
function readResumeText(user) {
  const account = user || readStoredUser();
  if (!account?.id && account?.id !== 0) return "";
  const scope = encodeURIComponent(account.id);
  try {
    const text = window.localStorage.getItem(`${RESUME_TEXT_KEY}:${scope}`);
    if (text && text.trim()) return text;
    const profile = JSON.parse(window.localStorage.getItem(`${RESUME_PROFILE_KEY}:${scope}`) || "null");
    return typeof profile?.resumeText === "string" ? profile.resumeText : "";
  } catch {
    return "";
  }
}

const fieldIcon = (fieldId) => domainCards.find((card) => card.id === fieldId)?.icon || BriefcaseBusiness;

function ExternalResourceLink({ resource, className = "exp-external-link", children }) {
  return (
    <a href={resource.url} target="_blank" rel="noopener noreferrer" className={className} aria-label={`${resource.name}, opens the official site in a new tab`}>
      {children || <>Visit {resource.name}</>} <ExternalLink size={14} aria-hidden="true" />
    </a>
  );
}

const STATUS_COPY = {
  matched: { label: "On your resume", icon: Check },
  related: { label: "Related skill found", icon: Shuffle },
  missing: { label: "Not found yet", icon: CircleDashed },
};

function SkillChecklist({ role, match }) {
  if (!match) {
    return (
      <>
        <p className="exp-muted">
          <Link to="/resume/dashboard" className="exp-inline-link">Add your resume</Link> to see which of these skills you already show.
        </p>
        <ul className="exp-skill-list">
          {[...role.coreSkills.map((name) => ({ name, core: true })), ...(role.extraSkills || []).map((name) => ({ name, core: false }))].map((skill) => (
            <li key={skill.name} className="exp-skill">
              <span className="exp-skill-name">{skill.name}</span>
              <span className="exp-skill-tier">{skill.core ? "Core" : "Good to have"}</span>
            </li>
          ))}
        </ul>
      </>
    );
  }
  return (
    <>
      <div className="exp-coverage" aria-label={`${match.coreMatched} of ${match.coreTotal} core skills found on your resume`}>
        <div className="exp-coverage-bar" aria-hidden="true"><span style={{ width: `${match.coverage}%` }} /></div>
        <p><strong>{match.coreMatched} of {match.coreTotal}</strong> core skills found on your saved resume.</p>
      </div>
      <ul className="exp-skill-list">
        {match.skills.map((skill) => {
          const { label, icon: Icon } = STATUS_COPY[skill.status];
          return (
            <li key={skill.name} className={`exp-skill exp-skill-${skill.status}`}>
              <Icon size={16} aria-hidden="true" className="exp-skill-icon" />
              <span className="exp-skill-name">{skill.name}</span>
              <span className="exp-skill-tier">{skill.core ? "Core" : "Good to have"}</span>
              <span className="exp-skill-status">{skill.status === "related" && skill.relatedTo?.length ? `You list ${skill.relatedTo.slice(0, 2).join(", ")}` : label}</span>
            </li>
          );
        })}
      </ul>
      <p className="exp-note">Matched by keywords in your saved resume text. Only add a skill to your resume if you can show it.</p>
    </>
  );
}

function RoleDetail({ role, resumeText }) {
  const headingRef = useRef(null);
  const match = useMemo(() => {
    try {
      return matchRoleSkills(role, resumeText);
    } catch {
      return null;
    }
  }, [role, resumeText]);
  const roadmap = useMemo(() => buildRoadmap(role, match), [role, match]);
  const resources = useMemo(() => recommendResources(role, RESOURCES, match), [role, match]);
  const links = roleActionLinks(role);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [role.id]);

  return (
    <article className="exp-role" aria-labelledby="exp-role-title">
      <header className="exp-role-head crop">
        <h2 id="exp-role-title" ref={headingRef} tabIndex={-1}>{role.title}</h2>
        <p className="exp-also">Field: {getField(role.field)?.name}</p>
        {role.alsoCalled?.length > 0 && <p className="exp-also">Also listed as: {role.alsoCalled.join(", ")}</p>}
        <p>{role.summary}</p>
        <nav className="exp-actions" aria-label={`Next steps for ${role.title}`}>
          <Link to={links.interview} className="primary-button exp-button"><Mic size={16} aria-hidden="true" /> Practise an interview for this role</Link>
          <Link to={links.ats} className="secondary-button exp-button"><FileSearch size={16} aria-hidden="true" /> Check resume for this role</Link>
          <Link to={links.assessment} className="secondary-button exp-button"><ClipboardCheck size={16} aria-hidden="true" /> Take an assessment</Link>
          <Link to={links.jobs} className="secondary-button exp-button"><BriefcaseBusiness size={16} aria-hidden="true" /> Find jobs</Link>
        </nav>
      </header>

      <div className="exp-role-grid">
        <section className="exp-panel" aria-labelledby="exp-skills-title">
          <h3 id="exp-skills-title">Skills checklist</h3>
          <SkillChecklist role={role} match={match} />
        </section>

        <section className="exp-panel" aria-labelledby="exp-kit-title">
          <h3 id="exp-kit-title">Tools to get hands-on with</h3>
          <ul className="exp-bullets">{role.tools.map((tool) => <li key={tool}>{tool}</li>)}</ul>
          <h3>Certifications & exams</h3>
          {role.credentials?.length ? (
            <ul className="exp-credentials">
              {role.credentials.map((item) => (
                <li key={item.name}><strong>{item.name}</strong><span>{item.by}</span>{item.note && <small>{item.note}</small>}</li>
              ))}
            </ul>
          ) : (
            <p className="exp-muted">No certification is usually expected; projects, internships and interviews matter more.</p>
          )}
          <p className="exp-note">Pay ranges vary widely by city, company and college, so we don't quote numbers. Compare current listings in Find Jobs.</p>
        </section>
      </div>

      <section className="exp-roadmap" aria-labelledby="exp-roadmap-title">
        <h3 id="exp-roadmap-title">Your roadmap</h3>
        <ol className="exp-stages">
          {roadmap.map((stage) => (
            <li key={stage.id} className="exp-stage">
              <span className="exp-stage-label">{stage.label}</span>
              <h4>{stage.title}</h4>
              <p className="exp-muted">{stage.description}</p>
              <ul className="exp-bullets">{stage.items.map((item) => <li key={item.text}>{item.text}</li>)}</ul>
            </li>
          ))}
        </ol>
      </section>

      <section className="exp-panel" aria-labelledby="exp-resources-title">
        <div className="exp-panel-head">
          <h3 id="exp-resources-title">Free resources for these skills</h3>
          <Link to={`/resources?field=${role.field}`} className="exp-inline-link">All {getField(role.field)?.name} resources</Link>
        </div>
        {resources.length ? (
          <ul className="exp-mini-resources">
            {resources.map((resource) => (
              <li key={resource.id}>
                <div>
                  <strong>{resource.name}</strong>
                  <small>Covers {resource.covers.join(", ")}</small>
                </div>
                <ExternalResourceLink resource={resource}>Open</ExternalResourceLink>
              </li>
            ))}
          </ul>
        ) : (
          <p className="exp-muted">Browse <Link to="/resources" className="exp-inline-link">Learning Resources</Link> for this field.</p>
        )}
      </section>
    </article>
  );
}

export function DomainsPage({ user }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const role = getRole(searchParams.get("role") || "");
  const fieldId = role?.field || (getField(searchParams.get("field") || "") ? searchParams.get("field") : "");
  const field = getField(fieldId);
  const roles = field ? getRolesForField(field.id) : [];
  const resumeText = useMemo(() => readResumeText(user), [user]);
  const rolesHeadingRef = useRef(null);

  const chooseField = (id) => {
    setSearchParams(id === fieldId ? {} : { field: id });
    if (id !== fieldId) window.requestAnimationFrame(() => rolesHeadingRef.current?.focus({ preventScroll: false }));
  };
  const chooseRole = (id) => setSearchParams({ field: fieldId, role: id });

  return (
    <main className="page-shell exp-page">
      <div className="wrap exp-wrap">
        <header className="exp-header">
          <h1>Find a role that fits, and the path to get there.</h1>
          <p>Pick a field, then an entry-level role. We compare the role's skills with your saved resume and lay out what to learn, what to build and how to apply.</p>
        </header>

        <section aria-labelledby="exp-fields-title">
          <h2 id="exp-fields-title" className="exp-step">1. Choose a field</h2>
          <div className="exp-field-grid">
            {FIELDS.map((item) => {
              const Icon = fieldIcon(item.id);
              const selected = item.id === fieldId;
              return (
                <button key={item.id} type="button" className={`exp-field${selected ? " is-selected" : ""}`} aria-pressed={selected} onClick={() => chooseField(item.id)}>
                  <span className="exp-field-icon" aria-hidden="true"><Icon size={18} aria-hidden="true" /></span>
                  <strong>{item.name}</strong>
                  <small>{item.summary}</small>
                  <span className="exp-field-count">{getRolesForField(item.id).length} roles</span>
                </button>
              );
            })}
          </div>
        </section>

        {field && (
          <section aria-labelledby="exp-roles-title">
            <h2 id="exp-roles-title" className="exp-step" ref={rolesHeadingRef} tabIndex={-1}>2. Choose a role in {field.name}</h2>
            <div className="exp-role-grid-list">
              {roles.map((item) => {
                const selected = item.id === role?.id;
                return (
                  <button key={item.id} type="button" className={`exp-role-option${selected ? " is-selected" : ""}`} aria-pressed={selected} onClick={() => chooseRole(item.id)}>
                    <strong>{item.title}</strong>
                    <small>{item.alsoCalled.slice(0, 2).join(", ")}</small>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {role && <RoleDetail key={role.id} role={role} resumeText={resumeText} />}
      </div>
    </main>
  );
}

/** Kept for older imports; /roadmap now redirects to the Career Explorer. */
export function RoadmapPage() {
  return <Navigate to="/domains" replace />;
}

/** Featured Albero Academy courses. The programs are paid, so each one shows its fee. */
function AcademySection({ courses }) {
  const programs = courses.filter((course) => course.kind === "program");
  const lessons = [
    { id: "track", title: "Free learning tracks", note: "Full paths with exercises, quizzes and a capstone." },
    { id: "tutorial", title: "Free tutorials", note: "Short step-by-step lessons on one topic." },
  ].map((group) => ({ ...group, items: courses.filter((course) => course.kind === group.id) })).filter((group) => group.items.length);

  return (
    <section className="exp-academy crop" aria-labelledby="exp-academy-title">
      <header className="exp-academy-head">
        <h2 id="exp-academy-title">Albero Academy</h2>
        <p>Courses from our own academy. {programs.length > 0 && "The career programs are paid; fees were last checked in December 2026, so confirm them on the program page."}</p>
      </header>
      {programs.length > 0 && (
        <div className="exp-academy-programs">
          {programs.map((course) => (
            <article key={course.id} className="exp-resource">
              <div className="exp-resource-top">
                <h3>{course.name}</h3>
                <span>{course.length}, {course.level.toLowerCase()}</span>
              </div>
              <p>{course.description}</p>
              <p className="exp-academy-cost">{course.cost}</p>
              <ul className="exp-tags" aria-label="Skills covered">
                {course.skills.slice(0, 5).map((skill) => <li key={skill}>{skill}</li>)}
              </ul>
              <ExternalResourceLink resource={course}>View program</ExternalResourceLink>
            </article>
          ))}
        </div>
      )}
      {lessons.length > 0 && (
        <div className="exp-academy-lessons">
          {lessons.map((group) => (
            <div key={group.id}>
              <h3>{group.title}</h3>
              <p className="exp-muted">{group.note}</p>
              <ul>
                {group.items.map((course) => (
                  <li key={course.id}>
                    <a href={course.url} target="_blank" rel="noopener noreferrer" aria-label={`${course.description}, opens Albero Academy in a new tab`}>{course.name}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function ResourcesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const field = getField(searchParams.get("field") || "") ? searchParams.get("field") : "all";
  const type = RESOURCE_TYPES.some((item) => item.id === searchParams.get("type")) ? searchParams.get("type") : "all";
  const query = searchParams.get("q") || "";
  const results = useMemo(() => filterResources(RESOURCES, { field, type, query }), [field, type, query]);
  const academy = useMemo(() => filterResources(ACADEMY_COURSES, { field, type, query }), [field, type, query]);
  const total = results.length + academy.length;
  const groups = RESOURCE_TYPES.map((item) => ({ ...item, items: results.filter((resource) => resource.type === item.id) })).filter((group) => group.items.length);

  const update = (changes) => {
    const next = { field, type, q: query, ...changes };
    const params = {};
    if (next.field && next.field !== "all") params.field = next.field;
    if (next.type && next.type !== "all") params.type = next.type;
    if (next.q) params.q = next.q;
    setSearchParams(params, { replace: true });
  };
  const hasFilters = field !== "all" || type !== "all" || query;

  return (
    <main className="page-shell exp-page">
      <div className="wrap exp-wrap">
        <header className="exp-header">
          <h1>Free places to learn, practise and prepare.</h1>
          <p>Official sites only: courses, coding and aptitude practice, interview prep and exam information picked for Indian students. Most are free; some charge for certificates, and Albero Academy career programs are paid.</p>
        </header>

        <section className="exp-filters" aria-label="Filter resources">
          <div className="exp-filter-row">
            <label className="exp-search">
              <span>Search</span>
              <span className="exp-search-box">
                <Search size={16} aria-hidden="true" />
                <input type="search" value={query} placeholder="e.g. SQL, aptitude, GATE, Figma" onChange={(event) => update({ q: event.target.value })} />
              </span>
            </label>
            <label className="exp-select">
              <span>Field</span>
              <select value={field} onChange={(event) => update({ field: event.target.value })}>
                <option value="all">All fields</option>
                {FIELDS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
          </div>
          <div className="exp-chips" role="group" aria-label="Resource type">
            {[{ id: "all", label: "All types" }, ...RESOURCE_TYPES].map((item) => (
              <button key={item.id} type="button" className={`exp-chip${type === item.id ? " is-selected" : ""}`} aria-pressed={type === item.id} onClick={() => update({ type: item.id })}>{item.label}</button>
            ))}
          </div>
          <p className="exp-muted" role="status" aria-live="polite">
            {total} {total === 1 ? "resource" : "resources"}
            {hasFilters && <>{" "}<button type="button" className="exp-link-button" onClick={() => setSearchParams({}, { replace: true })}>Clear filters</button></>}
          </p>
        </section>

        {academy.length > 0 && <AcademySection courses={academy} />}

        {groups.map((group) => (
          <section key={group.id} className="exp-resource-group" aria-labelledby={`exp-group-${group.id}`}>
            <h2 id={`exp-group-${group.id}`}>{group.label}</h2>
            <div className="exp-resource-grid">
              {group.items.map((resource) => (
                <article key={resource.id} className="exp-resource">
                  <div className="exp-resource-top">
                    <h3>{resource.name}</h3>
                    <span>{resource.provider}</span>
                  </div>
                  <p>{resource.description}</p>
                  <p className="exp-resource-cost">{resource.cost}</p>
                  {resource.skills.length > 0 && (
                    <ul className="exp-tags" aria-label="Skills covered">
                      {resource.skills.slice(0, 5).map((skill) => <li key={skill}>{skill}</li>)}
                    </ul>
                  )}
                  <ExternalResourceLink resource={resource} />
                </article>
              ))}
            </div>
          </section>
        ))}

        {total === 0 && (
          <div className="exp-panel exp-empty">
            <p>No resources match these filters. Try a broader search or <button type="button" className="exp-link-button" onClick={() => setSearchParams({}, { replace: true })}>clear the filters</button>.</p>
          </div>
        )}

        <section className="exp-panel exp-cta">
          <div>
            <h2>Not sure what to learn first?</h2>
            <p className="exp-muted">Pick a role in the Career Explorer. It compares the role with your resume and recommends resources for the skills you are missing.</p>
          </div>
          <Link to="/domains" className="primary-button exp-button">Open Career Explorer</Link>
        </section>
      </div>
    </main>
  );
}
