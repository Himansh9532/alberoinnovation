import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, FileSearch, Sparkles } from "lucide-react";
import { LOCATION_OPTIONS, locationLabel } from "../../../../../shared/jobs/locations.js";
import { ApiError, Message } from "../../resume/components/ResumeShared.jsx";
import { friendlyApiError } from "../../resume/services/ai-client.js";
import { readStoredText, storageKeys } from "../../resume/services/resume-store.js";
import { extractJobProfile, suggestRelatedTitles } from "../services/jobs-client.js";
import { EMPLOYMENT_LABELS, lpaFromRupees, rupeesFromLpa, WORK_MODE_LABELS } from "../services/job-view.js";
import { ChipEditor } from "./JobShared.jsx";

const DEGREES = [[0, "Not specified"], [1, "Diploma / 12th"], [2, "Bachelor's"], [3, "Master's"], [4, "PhD"]];
const DEFAULT_PREFERENCES = { locations: [], workModes: ["onsite", "hybrid", "remote"], employmentTypes: ["full-time"], salaryMin: null, salaryMax: null, industries: [] };
const FACT_FIELDS = ["fullName", "email", "phone", "currentTitle", "currentCompany", "previousTitles", "previousCompanies", "relatedTitles", "employment", "skills", "secondarySkills", "tools", "experienceYears", "degreeLevel", "degreeLabel", "education", "certifications", "industries", "domains", "functionalExpertise", "managementExperience"];

function emptyProfile() {
  return {
    fullName: "", email: "", phone: "", currentTitle: "", currentCompany: "", previousTitles: [], previousCompanies: [], targetTitles: [], relatedTitles: [],
    employment: [], skills: [], secondarySkills: [], tools: [], experienceYears: null, degreeLevel: 0, degreeLabel: "", education: [], certifications: [],
    industries: [], domains: [], functionalExpertise: [], managementExperience: "", preferences: { ...DEFAULT_PREFERENCES },
  };
}

/** Form state from a confirmed profile, or from an extracted draft (with default preferences). */
function toForm(source) {
  const base = emptyProfile();
  if (!source) return base;
  const form = { ...base };
  for (const key of Object.keys(base)) if (source[key] !== undefined && source[key] !== null) form[key] = source[key];
  form.experienceYears = source.experienceYears ?? null;
  form.preferences = { ...DEFAULT_PREFERENCES, ...(source.preferences || {}) };
  return form;
}

/** Bring freshly extracted facts into the form without touching targets or preferences. */
function mergeExtracted(form, extracted) {
  const next = { ...form };
  for (const field of FACT_FIELDS) {
    const value = extracted[field];
    if (Array.isArray(value) ? value.length : value !== "" && value !== null && value !== undefined) next[field] = value;
  }
  if (!next.targetTitles.length && extracted.currentTitle) next.targetTitles = [extracted.currentTitle];
  return next;
}

function toggle(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function profileForSave(form) {
  const { targetTitleSuggestions, resumeHash, aiStatus, extractedAt, ...rest } = form;
  return rest;
}

export function ProfileView({ workspace, user }) {
  const { profileState, confirmProfile, setExtracted } = workspace;
  const { profile, extracted, loading } = profileState;
  const [form, setForm] = useState(() => toForm(profile || extracted));
  const [initialised, setInitialised] = useState(!loading);
  const [extractState, setExtractState] = useState({ busy: false, error: null, message: "" });
  const [saveState, setSaveState] = useState({ busy: false, error: null });
  const [titleIdeas, setTitleIdeas] = useState({ busy: false, items: [], error: null });
  const [location, setLocation] = useState("");

  useEffect(() => {
    if (!loading && !initialised) {
      setForm(toForm(profile || extracted));
      setInitialised(true);
    }
  }, [loading, initialised, profile, extracted]);

  const resumeText = useMemo(() => {
    try {
      return readStoredText(window.localStorage, storageKeys(user?.id).resumeText);
    } catch {
      return "";
    }
  }, [user?.id]);

  const set = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));
  const setPref = (field) => (value) => setForm((current) => ({ ...current, preferences: { ...current.preferences, [field]: value } }));
  const dirty = JSON.stringify(profileForSave(form)) !== JSON.stringify(profileForSave(toForm(profile)));
  const newerDraft = profile && extracted && extracted.extractedAt && (!profileState.confirmedAt || extracted.extractedAt > profileState.confirmedAt);

  const extract = async (force = false) => {
    setExtractState({ busy: true, error: null, message: "" });
    try {
      const result = await extractJobProfile({ resumeText, force });
      setExtracted(result.extracted);
      if (!profile) setForm((current) => mergeExtracted(current, result.extracted));
      const aiNote = result.extracted.aiStatus === "ok" ? "" : " AI reading is unavailable right now, so designations and employers weren't read — add them below.";
      setExtractState({ busy: false, error: null, message: profile ? `New details read from your resume.${aiNote} Review them below before using them.` : `Details read from your resume.${aiNote} Check every field, then confirm.` });
    } catch (error) {
      setExtractState({ busy: false, error: friendlyApiError(error, "Your resume could not be read right now."), message: "" });
    }
  };

  const suggestTitles = async () => {
    const seed = form.targetTitles[0] || form.currentTitle;
    if (!seed) return;
    setTitleIdeas({ busy: true, items: [], error: null });
    try {
      const result = await suggestRelatedTitles(seed);
      setTitleIdeas({ busy: false, items: result.related || [], error: null });
    } catch (error) {
      setTitleIdeas({ busy: false, items: [], error: friendlyApiError(error, "Suggestions are unavailable right now.") });
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setSaveState({ busy: true, error: null });
    try {
      const saved = await confirmProfile(profileForSave(form));
      setForm(toForm(saved));
      setSaveState({ busy: false, error: null });
    } catch (error) {
      setSaveState({ busy: false, error: friendlyApiError(error, "Your profile could not be saved.") });
    }
  };

  if (loading || !initialised) return <p className="rs-muted" role="status">Loading your job profile…</p>;

  const titleSuggestions = [...new Set([...(titleIdeas.items || []), ...(extracted?.targetTitleSuggestions || []), ...(form.relatedTitles || [])])];
  const relatedSuggestions = [...new Set([...(titleIdeas.items || []), ...(extracted?.relatedTitles || [])])];
  const skillSuggestions = extracted ? [...new Set([...(extracted.skills || []), ...(extracted.secondarySkills || [])])] : [];
  const prefs = form.preferences;

  return (
    <form className="jd-profile" onSubmit={save}>
      <section className="rs-card">
        <div className="jd-section-head">
          <div>
            <h2>1. Read my resume</h2>
            <p className="rs-muted">We pick out your designations, employers, skills, experience and education. Nothing replaces your profile until you press <strong>Confirm profile</strong>, and your uploaded resume is never changed.</p>
          </div>
          <div className="rs-actions">
            <button type="button" className="primary-button" onClick={() => void extract(Boolean(extracted))} disabled={extractState.busy}><FileSearch size={16} aria-hidden="true" />{extractState.busy ? "Reading your resume…" : extracted ? "Read my resume again" : "Read my resume"}</button>
          </div>
        </div>
        {!resumeText && <Message tone="info">No resume in this browser — we'll use the copy saved to your account, if any. <Link to="/resume/dashboard">Upload or update your resume</Link></Message>}
        <p className="rs-fineprint">Your resume text is sent to our server and Google Gemini to read designations and employers. Anything the AI returns that isn't in your resume is discarded.</p>
        {extractState.message && <Message tone="success">{extractState.message}</Message>}
        <ApiError error={extractState.error} />
        {newerDraft && (
          <div className="jd-review">
            <p><Sparkles size={15} aria-hidden="true" /> Your resume has details newer than your confirmed profile{extracted.currentTitle ? ` (current designation: ${extracted.currentTitle})` : ""}.</p>
            <button type="button" className="secondary-button" onClick={() => setForm((current) => mergeExtracted(current, extracted))}>Use the new details in the form</button>
          </div>
        )}
        {form.employment.length > 0 && (
          <details className="jd-history">
            <summary>Employment history from your resume ({form.employment.length})</summary>
            <ul>{form.employment.map((item, index) => <li key={`${item.title}-${item.company}-${index}`}><strong>{item.title || "Role"}</strong>{item.company && ` · ${item.company}`}{(item.start || item.end) && <span className="rs-muted"> · {[item.start, item.current ? "Present" : item.end].filter(Boolean).join(" – ")}</span>}</li>)}</ul>
          </details>
        )}
      </section>

      <section className="rs-card">
        <h2>2. Designations</h2>
        <div className="jd-grid">
          <label className="rs-field"><span>Current designation</span><input value={form.currentTitle} maxLength={100} onChange={(event) => set("currentTitle")(event.target.value)} placeholder="e.g. Data Analyst" /></label>
          <label className="rs-field"><span>Current company</span><input value={form.currentCompany} maxLength={120} onChange={(event) => set("currentCompany")(event.target.value)} /></label>
        </div>
        <ChipEditor label="Target designations" hint="the roles you want; searched first" values={form.targetTitles} onChange={set("targetTitles")} suggestions={titleSuggestions} max={10} maxLength={100} placeholder="e.g. BI Analyst" />
        <div className="rs-actions">
          <button type="button" className="secondary-button" onClick={() => void suggestTitles()} disabled={titleIdeas.busy || !(form.targetTitles[0] || form.currentTitle)}><Sparkles size={15} aria-hidden="true" />{titleIdeas.busy ? "Finding similar titles…" : "Suggest similar titles"}</button>
        </div>
        <ApiError error={titleIdeas.error} />
        <ChipEditor label="Related designations" hint="equivalent titles employers use; they widen the search and count toward title matching" values={form.relatedTitles} onChange={set("relatedTitles")} suggestions={relatedSuggestions} max={15} maxLength={100} />
        <ChipEditor label="Previous designations" hint="remove any that aren't relevant" values={form.previousTitles} onChange={set("previousTitles")} max={10} maxLength={100} />
      </section>

      <section className="rs-card">
        <h2>3. Skills & experience</h2>
        <ChipEditor label="Primary skills" values={form.skills} onChange={set("skills")} suggestions={skillSuggestions} max={60} />
        <ChipEditor label="Secondary skills" values={form.secondarySkills} onChange={set("secondarySkills")} max={60} />
        <ChipEditor label="Tools & technologies" values={form.tools} onChange={set("tools")} max={40} />
        <div className="jd-grid">
          <label className="rs-field">
            <span>Total experience (years)</span>
            <input type="number" min="0" max="60" step="0.5" value={form.experienceYears ?? ""} onChange={(event) => set("experienceYears")(event.target.value === "" ? null : Number(event.target.value))} />
            <small>Calculated from the dated roles on your resume; correct it if needed.</small>
          </label>
          <label className="rs-field">
            <span>Highest education</span>
            <select value={form.degreeLevel} onChange={(event) => { const level = Number(event.target.value); setForm((current) => ({ ...current, degreeLevel: level, degreeLabel: level ? DEGREES[level][1] : "" })); }}>
              {DEGREES.map(([level, label]) => <option key={level} value={level}>{label}</option>)}
            </select>
          </label>
        </div>
        <ChipEditor label="Certifications" values={form.certifications} onChange={set("certifications")} max={20} maxLength={120} />
        <ChipEditor label="Industry experience" hint="suggested from your employers; edit freely" values={form.industries} onChange={set("industries")} max={10} />
        <ChipEditor label="Domain & functional expertise" values={form.functionalExpertise} onChange={set("functionalExpertise")} suggestions={form.domains} max={10} />
        <label className="rs-field"><span>Management experience <small>— optional</small></span><input value={form.managementExperience} maxLength={300} onChange={(event) => set("managementExperience")(event.target.value)} placeholder="e.g. Led a team of 4 analysts" /></label>
      </section>

      <section className="rs-card">
        <h2>4. Job preferences</h2>
        <div className="rs-field">
          <span id="jd-locations-label">Preferred locations <small>— pick several; matching jobs rank higher</small></span>
          {prefs.locations.length > 0 && (
            <ul className="jd-chips" aria-labelledby="jd-locations-label">
              {prefs.locations.map((id) => <li key={id}>{locationLabel(id)}<button type="button" onClick={() => setPref("locations")(prefs.locations.filter((item) => item !== id))} aria-label={`Remove ${locationLabel(id)}`}>×</button></li>)}
            </ul>
          )}
          {prefs.locations.length < 10 && (
            <select aria-labelledby="jd-locations-label" value={location} onChange={(event) => { const id = event.target.value; if (id && !prefs.locations.includes(id)) setPref("locations")([...prefs.locations, id]); setLocation(""); }}>
              <option value="">Add a location…</option>
              {LOCATION_OPTIONS.filter((option) => !prefs.locations.includes(option.id)).map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          )}
        </div>
        <fieldset className="jd-checks">
          <legend>Work mode</legend>
          {Object.entries(WORK_MODE_LABELS).map(([mode, label]) => <label key={mode} className="rs-check"><input type="checkbox" checked={prefs.workModes.includes(mode)} onChange={() => setPref("workModes")(toggle(prefs.workModes, mode))} />{label}</label>)}
        </fieldset>
        <fieldset className="jd-checks">
          <legend>Employment type</legend>
          {Object.entries(EMPLOYMENT_LABELS).map(([type, label]) => <label key={type} className="rs-check"><input type="checkbox" checked={prefs.employmentTypes.includes(type)} onChange={() => setPref("employmentTypes")(toggle(prefs.employmentTypes, type))} />{label}</label>)}
        </fieldset>
        <div className="jd-grid">
          <label className="rs-field"><span>Minimum salary (LPA)</span><input type="number" min="0" step="0.5" value={lpaFromRupees(prefs.salaryMin)} onChange={(event) => setPref("salaryMin")(rupeesFromLpa(event.target.value))} placeholder="e.g. 6" /></label>
          <label className="rs-field"><span>Maximum salary (LPA)</span><input type="number" min="0" step="0.5" value={lpaFromRupees(prefs.salaryMax)} onChange={(event) => setPref("salaryMax")(rupeesFromLpa(event.target.value))} placeholder="optional" /></label>
        </div>
        <ChipEditor label="Preferred industries" values={prefs.industries} onChange={setPref("industries")} suggestions={form.industries} max={10} />
      </section>

      <div className="jd-save-bar">
        <ApiError error={saveState.error} />
        {!form.currentTitle && !form.targetTitles.length && <Message tone="info">Add a current or target designation to continue.</Message>}
        <div className="rs-actions">
          <button type="submit" className="primary-button" disabled={saveState.busy || (!form.currentTitle && !form.targetTitles.length) || (profile && !dirty)}><CheckCircle2 size={16} aria-hidden="true" />{saveState.busy ? "Saving…" : profile ? "Save changes" : "Confirm profile"}</button>
          {profile && !dirty && <Link className="secondary-button" to="/jobs">Find matching jobs</Link>}
          {profile && !dirty && <span className="rs-muted">All changes saved.</span>}
        </div>
      </div>
    </form>
  );
}
