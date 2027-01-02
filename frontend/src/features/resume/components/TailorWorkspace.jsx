import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Download, Pencil, Printer, Sparkles } from "lucide-react";
import { analyzeAts } from "../../../../../shared/ats/ats-engine.js";
import { validateResumeText } from "../../../../../shared/resume-validation.js";
import { recordAtsCheck } from "../../ats/services/ats-history.js";
import { EXPERIENCE_LEVELS, TARGET_ROLES } from "../data/roles.js";
import { getTemplate, RESUME_TEMPLATES } from "../data/templates.js";
import { friendlyApiError, requestResumeAI } from "../services/ai-client.js";
import { downloadResumeDocx } from "../services/docx-export.js";
import { rankRoles } from "../services/career-match.js";
import { buildInterviewPrep } from "../services/interview-prep.js";
import { buildModelFromText, parseResumeBuilderText } from "../services/resume-builder-import.js";
import { saveResumeVersion } from "../services/resume-store.js";
import { addConfirmedSkills } from "../services/resume-tailor.js";
import { InterviewPrep } from "./InterviewPrep.jsx";
import { AiNotice, ApiError, AtsReport, Message, ResumeUpload } from "./ResumeShared.jsx";
import { ScaledResume } from "./ResumeDocument.jsx";
import { printResume } from "./printResume.jsx";

const MAX_JD = 12000;

const STEPS = [
  ["match", "Match"],
  ["resume", "Tailored resume"],
  ["interview", "Interview preparation"],
];

/** "Data Analyst at Acme" → role and company, so both can be used on their own. */
function splitJobTitle(title = "", company = "") {
  const [, role, employer] = company ? [] : title.match(/^(.+?)\s+at\s+(.+)$/i) || [];
  return { targetRole: (role || title).slice(0, 120), company: (company || employer || "").slice(0, 80) };
}

function readDraft(key) {
  try {
    return window.sessionStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function writeDraft(key, value) {
  try {
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
  } catch {
    // Drafts are a convenience only.
  }
}

function SkillOptIn({ result, onAdd }) {
  const candidates = useMemo(() => (result?.keywords?.hard || []).filter((item) => item.status !== "matched"), [result]);
  const [selected, setSelected] = useState([]);
  useEffect(() => setSelected((current) => current.filter((term) => candidates.some((item) => item.term === term))), [candidates]);
  if (!candidates.length) return null;
  const toggle = (term) => setSelected((current) => (current.includes(term) ? current.filter((item) => item !== term) : [...current, term]));
  return (
    <section className="rs-card" aria-labelledby="rs-optin-title">
      <h2 id="rs-optin-title">Skills the job asks for that your resume doesn't show</h2>
      <p>Tick only the skills you genuinely have and can talk about in an interview. Nothing is added unless you tick it. Then also show each one in a project or internship bullet.</p>
      <ul className="rs-optin">
        {candidates.map((item) => (
          <li key={item.term}>
            <label>
              <input type="checkbox" checked={selected.includes(item.term)} onChange={() => toggle(item.term)} />
              <span><strong>{item.term}</strong> <small>{item.tier === "required" ? "Required" : item.tier === "preferred" ? "Nice to have" : "Important"}{item.status === "related" ? `, you list ${item.relatedTo.join(", ")}` : ""}</small></span>
              <span className="rs-optin-hint">I have this skill, add it</span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" className="secondary-button" disabled={!selected.length} onClick={() => { onAdd(selected); setSelected([]); }}>
        Add {selected.length || ""} selected skill{selected.length === 1 ? "" : "s"} to my resume
      </button>
    </section>
  );
}

function Suggestions({ suggestions }) {
  if (!suggestions) return null;
  return (
    <section className="rs-card" aria-labelledby="rs-ideas-title">
      <h2 id="rs-ideas-title">Write it yourself</h2>
      <p>Starting points for this application. Use your own words and keep only what is true.</p>
      {suggestions.headline && <><h3>Headline</h3><p className="rs-quote">{suggestions.headline}</p></>}
      <h3>Summary starter</h3>
      <p className="rs-quote">{suggestions.summary}</p>
      {suggestions.bulletIdeas.length > 0 && (
        <>
          <h3>Bullet patterns for skills you may have used</h3>
          <ul className="rs-ideas">{suggestions.bulletIdeas.map((idea) => <li key={idea.skill}><strong>{idea.skill}:</strong> {idea.template}</li>)}</ul>
        </>
      )}
    </section>
  );
}

export function TailorWorkspace({ store, user }) {
  const { resumeText, extraction, profile, target, cloudEnabled } = store;
  const location = useLocation();
  const navigate = useNavigate();
  const draftKey = store.keys.tailorDraft;
  const { updateTarget } = store;
  const [jobDescription, setJobDescription] = useState(() => readDraft(draftKey));
  const [fromListing, setFromListing] = useState(null);
  const [editingJob, setEditingJob] = useState(() => !readDraft(draftKey).trim());
  const [saved, setSaved] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const step = STEPS.some(([id]) => id === searchParams.get("step")) ? searchParams.get("step") : "match";
  const [ai, setAi] = useState({ loading: false, error: null, result: null });
  const deferredJd = useDeferredValue(jobDescription);
  const deferredRole = useDeferredValue(target.targetRole);

  useEffect(() => {
    const job = location.state?.tailorJob;
    if (!job) return;
    const text = job.pasted ? job.description : [job.title && `${job.title}${job.company ? ` — ${job.company}` : ""}`, job.location, "", job.description].filter((line) => line !== undefined && line !== null).join("\n").trim();
    setJobDescription(text.slice(0, MAX_JD));
    writeDraft(draftKey, text.slice(0, MAX_JD));
    setFromListing(job.pasted ? null : job);
    setEditingJob(false);
    setSaved(null);
    updateTarget(splitJobTitle(job.title, job.company));
    setAi({ loading: false, error: null, result: null });
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate, draftKey, updateTarget]);

  const resumeValid = Boolean(resumeText) && validateResumeText(resumeText).valid;
  const result = useMemo(() => {
    if (!resumeValid) return null;
    try {
      return analyzeAts({ resumeText, jobDescription: deferredJd, jobTitle: deferredRole, meta: extraction });
    } catch (error) {
      console.error("[tailor] ATS analysis failed", error);
      return null;
    }
  }, [resumeValid, resumeText, deferredJd, deferredRole, extraction]);
  const hasJd = Boolean(result?.hasJobDescription);

  const addSkills = (skills) => {
    const { text, added } = addConfirmedSkills(resumeText, skills);
    if (!added.length) return;
    if (profile.lastSavedFromBuilder) store.updateProfile("skills", [profile.skills, `Additional: ${added.join(", ")}`].filter(Boolean).join("\n"));
    store.saveResumeText(text, extraction, `Added ${added.join(", ")} to your Skills section.`);
  };

  const runTailor = async () => {
    setAi({ loading: true, error: null, result: null });
    const level = EXPERIENCE_LEVELS.find((item) => item.id === target.level)?.label;
    try {
      const draft = await requestResumeAI({
        action: "tailor",
        resumeText,
        jobDescription,
        targetRole: [target.targetRole || result?.job?.title, level && `(${level})`].filter(Boolean).join(" ").slice(0, 120),
      });
      setAi({ loading: false, error: null, result: draft });
    } catch (error) {
      setAi({ loading: false, error: friendlyApiError(error, "The tailored draft could not be created. Please try again."), result: null });
    }
  };

  const draftModel = useMemo(() => (ai.result?.draft ? buildModelFromText(ai.result.draft) : null), [ai.result]);
  const documentProps = draftModel && { model: draftModel, template: getTemplate(profile.template).id, accentColor: profile.templateColor, photoDataUrl: profile.photoDataUrl, sectionSpacing: profile.sectionSpacing };

  const useDraft = () => {
    const draft = ai.result?.draft || "";
    const check = validateResumeText(draft);
    if (!check.valid) {
      setAi((current) => ({ ...current, error: { message: "This draft doesn't look like a complete resume, so it wasn't saved. Edit it first or try again." } }));
      return;
    }
    if (!window.confirm("Replace your main resume with this AI draft? Every tool will use it, and your previous text will be overwritten.")) return;
    store.patchProfile({ lastSavedFromBuilder: false });
    store.saveResumeText(draft, { kind: "text" }, "The tailored draft is now your main resume.");
  };

  const prep = useMemo(() => buildInterviewPrep(result, target.company.trim()), [result, target.company]);
  const jobRole = useMemo(() => (hasJd ? rankRoles(`${deferredRole}\n${deferredJd}`, 1)[0]?.role : null), [hasJd, deferredRole, deferredJd]);
  const jobName = [target.targetRole.trim() || result?.job?.title || "This job", target.company.trim()].filter(Boolean).join(", ");

  // Opening the match for a job counts as checking the resume against it.
  const showingMatch = hasJd && !editingJob;
  useEffect(() => {
    if (showingMatch) recordAtsCheck(user, result);
  }, [showingMatch, result, user]);

  const goTo = (id) => {
    setSearchParams(id === "match" ? {} : { step: id });
    window.scrollTo(0, 0);
  };

  /** Keeps a copy for this job under Saved versions. The main resume stays as it is. */
  const saveVersion = (text) => {
    if (!validateResumeText(text).valid) {
      setSaved({ tone: "error", text: "This draft doesn't look like a complete resume, so it wasn't saved. Edit it first or try again." });
      return;
    }
    const { profile: parsed, sections } = parseResumeBuilderText(text);
    const ok = saveResumeVersion(window.localStorage, store.keys, {
      id: window.crypto?.randomUUID?.() || String(Date.now()),
      name: jobName,
      resumeText: text,
      profile: { ...parsed, builderSections: sections.map(({ key }) => key), template: getTemplate(profile.template).id, templateColor: profile.templateColor },
    });
    setSaved(ok
      ? { tone: "success", text: `Saved as “${jobName.slice(0, 80)}” in this browser. Your main resume hasn't changed.`, link: true }
      : { tone: "error", text: "This browser's storage is full, so the version wasn't saved. Delete an older version in the Builder and try again." });
  };

  const aiDisabledReason = !cloudEnabled ? "" : !resumeValid ? "Add a valid resume first." : jobDescription.trim().length < 40 ? "Paste the job description first." : resumeText.length > MAX_JD ? "Your resume is over 12,000 characters. Shorten it to use AI." : "";

  return (
    <>
      <header className="rs-page-head">
        <div>
          <h1>Prepare for a Job</h1>
          <p>Add one job description. You get your match, a resume tailored to it, and what to rehearse for the interview.</p>
        </div>
      </header>

      {hasJd && !editingJob ? (
        <section className="rs-job-bar" aria-label="The job you are preparing for">
          <div>
            <strong>{jobName}</strong>
            <small>{jobDescription.trim().split(/\s+/).length.toLocaleString("en-IN")} words from the job description{fromListing?.url && <>. Job boards shorten these: <a href={fromListing.url} target="_blank" rel="noopener noreferrer">open the listing</a> and paste the full text for an accurate match</>}</small>
          </div>
          <button type="button" className="secondary-button" onClick={() => setEditingJob(true)}><Pencil size={15} aria-hidden="true" />Change job</button>
        </section>
      ) : (
        <section className="rs-card rs-tailor-inputs crop" aria-label="Job details">
          <label className="rs-field rs-field--full">
            <span>Job description</span>
            <textarea
              rows={9}
              maxLength={MAX_JD}
              value={jobDescription}
              onChange={(event) => { setJobDescription(event.target.value); writeDraft(draftKey, event.target.value); setEditingJob(true); }}
              placeholder="Paste the full job description: responsibilities, requirements and eligibility (CGPA, batch, degree)…"
            />
            <small>{jobDescription.length.toLocaleString("en-IN")} / 12,000 characters. Read in your browser.</small>
          </label>
          <div className="rs-grid-3">
            <label className="rs-field">
              <span>Role <small>(optional)</small></span>
              <input list="rs-role-options" value={target.targetRole} maxLength={120} onChange={(event) => store.updateTarget({ targetRole: event.target.value })} placeholder={result?.job?.title || "e.g. Data Analyst"} />
              <datalist id="rs-role-options">{TARGET_ROLES.map((role) => <option key={role} value={role} />)}</datalist>
            </label>
            <label className="rs-field">
              <span>Company <small>(optional)</small></span>
              <input value={target.company} maxLength={80} onChange={(event) => store.updateTarget({ company: event.target.value })} placeholder="e.g. Infosys" />
            </label>
            <label className="rs-field">
              <span>Your experience level</span>
              <select value={target.level} onChange={(event) => store.updateTarget({ level: event.target.value })}>
                {EXPERIENCE_LEVELS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
          </div>
          {resumeValid && (
            <div className="rs-actions">
              <button type="button" className="primary-button" disabled={!hasJd} onClick={() => { if (!target.targetRole.trim()) updateTarget(splitJobTitle(result.job?.title, target.company)); setEditingJob(false); goTo("match"); }}>Prepare me for this job</button>
              {!hasJd && <span className="rs-muted">Paste at least a few lines (12+ words). No job yet? <Link to="/resume/job-match">Search for one</Link>.</span>}
            </div>
          )}
        </section>
      )}

      {!resumeValid && (
        <section className="rs-card">
          <h2>Add your resume once</h2>
          <p>Every tool will use it after this. You can also <Link to="/resume/builder">build one</Link>.</p>
          <ResumeUpload hasResume={Boolean(resumeText)} onLoaded={(text, meta, fileName) => { store.patchProfile({ lastSavedFromBuilder: false }); store.saveResumeText(text, meta, `${fileName} added.`); }} />
        </section>
      )}

      {result && hasJd && !editingJob && (
        <>
          <nav className="rs-steps" aria-label="Preparation steps">
            {STEPS.map(([id, label], index) => (
              <button key={id} type="button" className={step === id ? "is-active" : ""} aria-current={step === id ? "step" : undefined} onClick={() => goTo(id)}><span>{index + 1}</span>{label}</button>
            ))}
          </nav>

          {step === "match" && (
            <>
              <section className="rs-card" aria-label="Job match">
                <AtsReport result={result} title="Job match score" />
              </section>
              <div className="rs-actions"><button type="button" className="primary-button" onClick={() => goTo("resume")}>Next: tailor your resume <ArrowRight size={16} aria-hidden="true" /></button></div>
            </>
          )}

          {step === "resume" && (
            <>
              <SkillOptIn result={result} onAdd={addSkills} />

              <section className="rs-card" aria-labelledby="rs-ai-tailor-title">
                <div className="rs-card-head">
                  <div>
                    <h2 id="rs-ai-tailor-title">Write a tailored draft with AI</h2>
                    <p>AI reorders and rewrites your existing content for this job. It is told never to add skills or results you didn't write. Your resume and the job description are sent to the AI provider only when you press the button.</p>
                  </div>
                  <button type="button" className={ai.result ? "secondary-button" : "primary-button"} onClick={() => { setSaved(null); void runTailor(); }} disabled={!cloudEnabled || ai.loading || Boolean(aiDisabledReason)}>
                    <Sparkles size={16} aria-hidden="true" />{ai.loading ? "Writing draft…" : ai.result ? "Write it again" : "Create tailored draft"}
                  </button>
                </div>
                <AiNotice enabled={cloudEnabled} />
                {aiDisabledReason && <p className="rs-muted">{aiDisabledReason}</p>}
                <ApiError error={ai.error} />
                {ai.result && draftModel && (
                  <div className="rs-tailor-result">
                    <div>
                      <span className="rs-guidance">AI draft: verify every line before you use it</span>
                      <h3>What changed</h3>
                      <ul>{ai.result.changes.map((item, index) => <li key={index}>{item}</li>)}</ul>
                      {ai.result.reviewNotes.length > 0 && <><h3>Check before applying</h3><ul>{ai.result.reviewNotes.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
                      <label className="rs-field">
                        <span>Template for download</span>
                        <select value={getTemplate(profile.template).id} onChange={(event) => store.updateProfile("template", event.target.value)}>
                          {RESUME_TEMPLATES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                      </label>
                      <div className="rs-actions">
                        <button type="button" className="primary-button" onClick={() => saveVersion(ai.result.draft)}>Save for this job</button>
                        <button type="button" className="secondary-button" onClick={() => void downloadResumeDocx(draftModel, documentProps).catch(() => setAi((current) => ({ ...current, error: { message: "The Word file could not be created. Please try again." } })))}><Download size={16} aria-hidden="true" />Word (.docx)</button>
                        <button type="button" className="secondary-button" onClick={() => printResume(documentProps)}><Printer size={16} aria-hidden="true" />Print / PDF</button>
                        <button type="button" className="rs-link-button" onClick={useDraft}>Make it my main resume</button>
                      </div>
                    </div>
                    <ScaledResume {...documentProps} />
                  </div>
                )}
                {!ai.result && (
                  <div className="rs-actions">
                    <button type="button" className="secondary-button" onClick={() => saveVersion(resumeText)}>Save a copy for this job</button>
                    <span className="rs-muted">Keeps your current resume as a separate version you can edit for this job in the Builder.</span>
                  </div>
                )}
                {saved && <Message tone={saved.tone}>{saved.text}{saved.link && <> Open it from <Link to="/resume/builder">Saved versions in the Builder</Link>.</>}</Message>}
              </section>

              <Suggestions suggestions={result.suggestions} />
              <div className="rs-actions"><button type="button" className="primary-button" onClick={() => goTo("interview")}>Next: prepare for the interview <ArrowRight size={16} aria-hidden="true" /></button></div>
            </>
          )}

          {step === "interview" && prep && <InterviewPrep prep={prep} knockouts={(result.knockouts || []).filter((item) => item.id !== "required-skills")} role={jobRole} />}
        </>
      )}
    </>
  );
}
