import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, ClipboardCopy, FileText, LoaderCircle, Printer, ShieldCheck, Sparkles, Upload, X, XCircle } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { analyzeAts } from "../../../../shared/ats/ats-engine.js";
import { SAMPLE_JOB_DESCRIPTION, SAMPLE_RESUME } from "./services/ats-samples.js";
import "./ats-checker.css";

const RESUME_STORAGE_KEY = "skillai-resume-text";
const ATS_LAST_CHECK_KEY = "skillai-ats-last-check";
const MAX_JD_LENGTH = 15000;
const MAX_RESUME_LENGTH = 30000;

const PRIORITY_LABELS = { critical: "Fix first", high: "High impact", medium: "Worth doing", low: "Polish" };
const TIER_LABELS = { required: "Required", important: "Important", preferred: "Preferred" };
const STATUS_LABELS = { matched: "Found", related: "Related", missing: "Missing" };
const CHECK_GROUPS = [
  ["parse", "File & parsing"],
  ["contact", "Contact details"],
  ["sections", "Structure"],
  ["content", "Content quality"],
  ["india", "Clean-up (common in Indian resumes)"],
];

const userKey = (base, user) => `${base}:${encodeURIComponent(String(user?.id ?? "anonymous"))}`;

/** The Resume Hub stores raw text per user; older builds used one JSON-encoded global key. */
function readSavedResume(user) {
  for (const key of [userKey(RESUME_STORAGE_KEY, user), RESUME_STORAGE_KEY]) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      try {
        const value = JSON.parse(raw);
        if (typeof value === "string") return value;
        if (value && typeof value.text === "string") return value.text;
      } catch {
        return raw;
      }
    } catch {
      return "";
    }
  }
  return "";
}

/** Lets the dashboard's "next best action" know a check was run. */
function recordAtsCheck(user, result, jobTitle) {
  if (!user) return;
  try {
    window.localStorage.setItem(userKey(ATS_LAST_CHECK_KEY, user), JSON.stringify({
      score: result.score,
      jobTitle: result.job?.title || jobTitle || "",
      checkedAt: new Date().toISOString(),
    }));
  } catch {
    // Storage full or blocked — the report still shows.
  }
}

function ScoreGauge({ score, tone }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const bounded = Math.max(0, Math.min(100, score));
  return (
    <div className={`ats-gauge ats-tone-${tone}`} role="img" aria-label={`ATS score ${bounded} out of 100`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="ats-gauge-track" cx="60" cy="60" r={radius} />
        <circle className="ats-gauge-value" cx="60" cy="60" r={radius} style={{ strokeDasharray: `${(circumference * bounded) / 100} ${circumference}` }} />
        {/* 75% target marker */}
        <line className="ats-gauge-target" x1="60" y1="2" x2="60" y2="14" transform="rotate(270 60 60)" />
      </svg>
      <span><strong>{bounded}</strong><small>/ 100</small></span>
    </div>
  );
}

function StatusIcon({ status }) {
  if (status === "pass" || status === "matched") return <CheckCircle2 size={16} aria-hidden="true" className="ats-icon-pass" />;
  if (status === "warn" || status === "related") return <AlertTriangle size={16} aria-hidden="true" className="ats-icon-warn" />;
  return <XCircle size={16} aria-hidden="true" className="ats-icon-fail" />;
}

function CopyButton({ text, label = "Copy" }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="ats-copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check size={14} aria-hidden="true" /> : <ClipboardCopy size={14} aria-hidden="true" />} {copied ? "Copied" : label}
    </button>
  );
}

function KeywordList({ items, emptyText }) {
  if (!items.length) return <p className="ats-muted">{emptyText}</p>;
  return (
    <ul className="ats-keywords">
      {items.map((item) => (
        <li key={`${item.term}-${item.status}`} className={`ats-keyword ats-keyword-${item.status}`}>
          <StatusIcon status={item.status} />
          <span className="ats-keyword-term">{item.term}</span>
          {item.tier && TIER_LABELS[item.tier] && <span className={`ats-tier ats-tier-${item.tier}`}>{TIER_LABELS[item.tier]}</span>}
          <span className="ats-keyword-note">
            {item.status === "matched" && (item.inContext === false && !item.soft ? "Only in skills list" : `${item.resumeCount ?? ""}${item.resumeCount ? "× in resume" : "Found"}`)}
            {item.status === "related" && `You have ${item.relatedTo.join(", ")}`}
            {item.status === "missing" && `${item.jdCount}× in job description`}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function AtsCheckerPage({ user = null }) {
  const [searchParams] = useSearchParams();
  const [resumeText, setResumeText] = useState("");
  const [resumeMeta, setResumeMeta] = useState({});
  const [fileName, setFileName] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [jobTitle, setJobTitle] = useState(() => searchParams.get("role") || "");
  const [inputMode, setInputMode] = useState("upload");
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [keywordTab, setKeywordTab] = useState("hard");
  const resultRef = useRef(null);
  const fileInputRef = useRef(null);
  const savedResume = useMemo(() => (user ? readSavedResume(user) : ""), [user]);

  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  const handleFile = async (file) => {
    if (!file) return;
    setError("");
    setExtracting(true);
    setResult(null);
    try {
      const { extractResumeFile } = await import("../resume/services/resume-extract.js");
      const { text, meta } = await extractResumeFile(file);
      setResumeText(text);
      setResumeMeta(meta || {});
      setFileName(file.name);
    } catch (extractError) {
      setResumeText("");
      setFileName("");
      setError(extractError?.message || "That file could not be read. Upload a PDF, DOCX or TXT resume.");
    } finally {
      setExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const runCheck = (event) => {
    event?.preventDefault();
    const text = resumeText.trim();
    if (text.replace(/\s/g, "").length < 150) {
      // Keep a specific file-reading error if there is one.
      setError((current) => current || "Add your resume first — upload a file or paste at least a few lines of resume text.");
      return;
    }
    setError("");
    try {
      const report = analyzeAts({ resumeText: text, jobDescription, jobTitle, meta: inputMode === "paste" ? { kind: "text" } : resumeMeta });
      setResult(report);
      recordAtsCheck(user, report, jobTitle);
    } catch {
      setError("Something went wrong while analysing this resume. Try pasting the text instead.");
    }
  };

  const loadSample = () => {
    setInputMode("paste");
    setResumeText(SAMPLE_RESUME);
    setResumeMeta({ kind: "text" });
    setFileName("");
    setJobDescription(SAMPLE_JOB_DESCRIPTION);
    setJobTitle("");
    setResult(null);
    setError("");
  };

  const groupedRecommendations = useMemo(() => {
    if (!result) return [];
    const groups = new Map();
    for (const item of result.recommendations) groups.set(item.priority, [...(groups.get(item.priority) || []), item]);
    return ["critical", "high", "medium", "low"].filter((priority) => groups.has(priority)).map((priority) => [priority, groups.get(priority)]);
  }, [result]);

  const keywordTabs = result?.hasJobDescription ? [
    ["hard", "Hard skills", result.keywords.hard],
    ["soft", "Soft skills", result.keywords.soft],
    ["other", "Other JD terms", result.keywords.other],
  ] : [];
  const activeKeywords = keywordTabs.find(([id]) => id === keywordTab)?.[2] || [];
  const missingHard = result?.keywords.hard.filter((item) => item.status !== "matched") || [];

  return (
    <main className="page-shell ats-page">
      <section className="wrap ats-hero" aria-labelledby="ats-title">
        <div className="ats-hero-copy">
          <span className="eyebrow">Free ATS resume checker</span>
          <h1 id="ats-title">See your resume the way an ATS and a recruiter will.</h1>
          <p>Paste a job description and get a match score, the exact keywords you are missing, eligibility checks (experience, degree, CGPA, batch) and a prioritised fix list. Everything runs in your browser — your resume is not uploaded.</p>
        </div>
        <img
          className="ats-hero-art"
          src="/illustrations/ats-checker.webp"
          alt="A student reviewing her resume under a magnifying glass, with matched keywords ticked and a job posting linked to it"
          width={1040}
          height={693}
          decoding="async"
        />
      </section>

      <form className="wrap ats-input-grid" onSubmit={runCheck} aria-label="ATS check inputs">
        <section className="ats-card ats-input-card" aria-labelledby="ats-resume-heading">
          <div className="ats-card-heading">
            <h2 id="ats-resume-heading"><span className="ats-step">1</span> Your resume</h2>
            <div className="ats-segmented" role="group" aria-label="Resume input method">
              <button type="button" aria-pressed={inputMode === "upload"} onClick={() => setInputMode("upload")}>Upload file</button>
              <button type="button" aria-pressed={inputMode === "paste"} onClick={() => setInputMode("paste")}>Paste text</button>
            </div>
          </div>
          {inputMode === "upload" ? (
            <div
              className="ats-dropzone"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                void handleFile(event.dataTransfer.files?.[0]);
              }}
            >
              <Upload size={22} aria-hidden="true" />
              <p><strong>{fileName || "Drop your resume here"}</strong><br /><span className="ats-muted">{fileName ? `${resumeText.split(/\s+/).filter(Boolean).length} words extracted${resumeMeta.pages ? ` · ${resumeMeta.pages} page${resumeMeta.pages > 1 ? "s" : ""}` : ""}` : "PDF, DOCX or TXT · up to 8 MB"}</span></p>
              <label className="secondary-button ats-file-button">
                {extracting ? <LoaderCircle size={16} className="ats-spin" aria-hidden="true" /> : <FileText size={16} aria-hidden="true" />}
                {extracting ? "Reading file…" : fileName ? "Choose another file" : "Choose file"}
                <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={(event) => void handleFile(event.target.files?.[0])} disabled={extracting} />
              </label>
              {savedResume && !fileName && (
                <button type="button" className="text-link" onClick={() => { setResumeText(savedResume); setResumeMeta({ kind: "text" }); setFileName("Saved resume from your workspace"); }}>
                  Use my saved resume
                </button>
              )}
            </div>
          ) : (
            <label className="ats-field">
              <span className="visually-hidden">Resume text</span>
              <textarea value={resumeText} maxLength={MAX_RESUME_LENGTH} rows={14} onChange={(event) => { setResumeText(event.target.value); setResumeMeta({ kind: "text" }); }} placeholder="Paste the full text of your resume, including headings like Education, Projects and Skills." />
            </label>
          )}
        </section>

        <section className="ats-card ats-input-card" aria-labelledby="ats-jd-heading">
          <div className="ats-card-heading">
            <h2 id="ats-jd-heading"><span className="ats-step">2</span> Job description <small>(recommended)</small></h2>
          </div>
          <label className="ats-field">
            <span>Job title <small>(optional — detected automatically)</small></span>
            <input type="text" value={jobTitle} maxLength={100} onChange={(event) => setJobTitle(event.target.value)} placeholder="e.g. Data Analyst" />
          </label>
          <label className="ats-field">
            <span>Full job description</span>
            <textarea value={jobDescription} maxLength={MAX_JD_LENGTH} rows={10} onChange={(event) => setJobDescription(event.target.value)} placeholder="Paste the whole posting — responsibilities, requirements and eligibility. Without it you get a general ATS readiness score." />
          </label>
        </section>

        <div className="ats-actions">
          <button type="submit" className="primary-button" disabled={extracting}>Check my resume <ArrowRight size={16} aria-hidden="true" /></button>
          <button type="button" className="text-link" onClick={loadSample}>Try a sample resume and job</button>
          {error && <p className="ats-error" role="alert">{error}</p>}
        </div>
      </form>

      <p className="wrap ats-privacy"><ShieldCheck size={16} aria-hidden="true" /> Runs entirely on your device. The score estimates how applicant tracking systems and recruiter keyword searches would rank this resume for this job — vendors do not publish their exact algorithms, so treat it as guidance. Never add a skill you cannot back up in an interview.</p>

      {result && (
        <section className="wrap ats-results" aria-labelledby="ats-results-title" tabIndex={-1} ref={resultRef}>
          <h2 id="ats-results-title" className="visually-hidden">Your ATS report</h2>

          <div className="ats-card ats-summary">
            <ScoreGauge score={result.score} tone={result.verdict.tone} />
            <div className="ats-summary-copy">
              <span className={`ats-verdict ats-tone-${result.verdict.tone}`}>{result.verdict.label}</span>
              <p>{result.verdict.summary}</p>
              <p className="ats-muted">{result.hasJobDescription ? "Aim for 75+ before applying. " : "Paste a job description above to see your match for a specific role. "}Fix the items marked “Fix first” — they move the score most.</p>
              <div className="ats-summary-actions">
                <button type="button" className="secondary-button" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print / save report</button>
                {user
                  ? <Link className="secondary-button" to="/resume/match-tailor">Tailor my resume <ArrowRight size={16} aria-hidden="true" /></Link>
                  : <Link className="secondary-button" to="/register" state={{ from: "/resume/builder" }}>Build a better resume free <ArrowRight size={16} aria-hidden="true" /></Link>}
              </div>
            </div>
          </div>

          {result.knockouts.length > 0 && (
            <div className="ats-card ats-knockouts" role="note" aria-labelledby="ats-knockouts-title">
              <h3 id="ats-knockouts-title"><X size={18} aria-hidden="true" /> Likely to be filtered out on</h3>
              <ul>
                {result.knockouts.map((item) => <li key={item.id}><strong>{item.title}.</strong> {item.detail}</li>)}
              </ul>
            </div>
          )}

          <div className="ats-two-col">
            <section className="ats-card" aria-labelledby="ats-breakdown-title">
              <h3 id="ats-breakdown-title">Score breakdown</h3>
              <ul className="ats-breakdown">
                {result.breakdown.map((item) => (
                  <li key={item.id}>
                    <div className="ats-breakdown-row"><span>{item.label}</span><strong>{Math.round(item.score)}<small>/{item.max}</small></strong></div>
                    <div className="ats-bar" aria-hidden="true"><span style={{ width: `${(item.score / item.max) * 100}%` }} /></div>
                    <p>{item.detail}</p>
                  </li>
                ))}
              </ul>
            </section>

            {result.hasJobDescription ? (
              <section className="ats-card" aria-labelledby="ats-fit-title">
                <h3 id="ats-fit-title">What the job asks for vs. your resume</h3>
                <dl className="ats-fit">
                  <div><dt>Job title</dt><dd>{result.job.title || "Not detected"}</dd><dd className={`ats-fit-status ats-fit-${result.job.titleStatus}`}>{{ exact: "Exact title in resume", core: "Close title in resume", partial: "Partly in resume", missing: "Not in resume", "not-detected": "—" }[result.job.titleStatus]}</dd></div>
                  <div><dt>Experience</dt><dd>{result.job.minYears ? `${result.job.minYears}+ years` : result.job.fresherFriendly ? "Freshers / entry level" : "Not specified"}</dd><dd className={`ats-fit-status ats-fit-${result.job.experienceStatus}`}>You: {result.resume.experienceYears} yrs{result.resume.experienceYears !== result.resume.fullTimeYears ? " incl. internships" : ""}</dd></div>
                  <div><dt>Education</dt><dd>{result.job.education.level ? `${result.job.education.levelLabel}${result.job.education.fields.length ? ` · ${result.job.education.fields.join(" / ")}` : ""}` : "Not specified"}</dd><dd className="ats-fit-status">You: {result.resume.degreeLabel}{result.resume.fields.length ? ` · ${result.resume.fields.slice(0, 2).join(" / ")}` : ""}</dd></div>
                  {(result.job.education.minCgpa !== null || result.job.education.minPercent !== null) && (
                    <div><dt>Academic cut-off</dt><dd>{[result.job.education.minCgpa !== null && `CGPA ${result.job.education.minCgpa}+`, result.job.education.minPercent !== null && `${result.job.education.minPercent}%+`].filter(Boolean).join(" · ")}</dd><dd className="ats-fit-status">You: {[result.resume.cgpa !== null && `CGPA ${result.resume.cgpa}`, result.resume.percent !== null && `${result.resume.percent}%`].filter(Boolean).join(" · ") || "Not found on resume"}</dd></div>
                  )}
                  {result.job.education.batchYears.length > 0 && (
                    <div><dt>Batch</dt><dd>{result.job.education.batchYears.join(" / ")}</dd><dd className="ats-fit-status">You: {result.resume.graduationYear ?? "Not found"}</dd></div>
                  )}
                  {result.job.certifications.length > 0 && (
                    <div><dt>Certifications</dt><dd>{result.job.certifications.join(", ")}</dd><dd className="ats-fit-status">{result.job.certificationsMissing.length ? `Missing: ${result.job.certificationsMissing.join(", ")}` : "All found"}</dd></div>
                  )}
                </dl>
              </section>
            ) : (
              <section className="ats-card" aria-labelledby="ats-detected-title">
                <h3 id="ats-detected-title">What an ATS reads from your resume</h3>
                <dl className="ats-fit">
                  <div><dt>Sections found</dt><dd>{result.resume.sections.map((section) => section.heading).join(", ") || "None recognised"}</dd></div>
                  <div><dt>Experience</dt><dd>{result.resume.experienceYears} years from dated roles</dd></div>
                  <div><dt>Education</dt><dd>{result.resume.degreeLabel}{result.resume.cgpa !== null ? ` · CGPA ${result.resume.cgpa}` : ""}</dd></div>
                  <div><dt>Hard skills</dt><dd>{result.resume.skills.filter((skill) => skill.category !== "soft").map((skill) => skill.term).join(", ") || "None recognised"}</dd></div>
                </dl>
              </section>
            )}
          </div>

          {result.hasJobDescription && (
            <section className="ats-card" aria-labelledby="ats-keywords-title">
              <div className="ats-card-heading">
                <h3 id="ats-keywords-title">Keyword match</h3>
                <div className="ats-tabs" role="tablist" aria-label="Keyword groups">
                  {keywordTabs.map(([id, label, items]) => (
                    <button key={id} type="button" role="tab" aria-selected={keywordTab === id} onClick={() => setKeywordTab(id)}>
                      {label} <span>{items.filter((item) => item.status === "matched").length}/{items.length}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div role="tabpanel">
                <KeywordList items={activeKeywords} emptyText="No terms of this type were found in the job description." />
              </div>
              {result.keywordTable.length > 0 && (
                <details className="ats-table-details">
                  <summary>Keyword frequency: job description vs. your resume</summary>
                  <div className="ats-table-wrap">
                    <table className="ats-table">
                      <thead><tr><th scope="col">Term</th><th scope="col">Importance</th><th scope="col">In JD</th><th scope="col">In resume</th></tr></thead>
                      <tbody>
                        {result.keywordTable.map((row) => (
                          <tr key={`${row.term}-${row.category}`} className={`ats-row-${row.status}`}>
                            <th scope="row">{row.term}</th>
                            <td>{TIER_LABELS[row.tier] || "—"}</td>
                            <td>{row.jdCount}</td>
                            <td>{row.resumeCount || (row.status === "related" ? "related" : 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </section>
          )}

          <section className="ats-card" aria-labelledby="ats-fixes-title">
            <h3 id="ats-fixes-title">What to fix — in this order</h3>
            {groupedRecommendations.length === 0 ? <p className="ats-muted">Nothing important to fix. Tailor your summary for each application.</p> : groupedRecommendations.map(([priority, items]) => (
              <div key={priority} className={`ats-priority ats-priority-${priority}`}>
                <h4>{PRIORITY_LABELS[priority]}</h4>
                <ol>
                  {items.map((item, index) => (
                    <li key={`${item.title}-${index}`}><span className="ats-area">{item.area}</span><strong>{item.title}</strong><p>{item.detail}</p></li>
                  ))}
                </ol>
              </div>
            ))}
          </section>

          {result.suggestions && (
            <section className="ats-card" aria-labelledby="ats-include-title">
              <h3 id="ats-include-title">What to include</h3>
              <div className="ats-suggestion-grid">
                {result.suggestions.headline && (
                  <article>
                    <h4>Headline under your name</h4>
                    <p className="ats-quote">{result.suggestions.headline}</p>
                    <CopyButton text={result.suggestions.headline} />
                  </article>
                )}
                <article>
                  <h4>Summary starter</h4>
                  <p className="ats-quote">{result.suggestions.summary}</p>
                  <CopyButton text={result.suggestions.summary} />
                  <p className="ats-muted">Replace the [bracketed] parts with your own facts.</p>
                </article>
                {result.suggestions.bulletIdeas.length > 0 && (
                  <article>
                    <h4>Bullet ideas for missing skills you genuinely have</h4>
                    <ul className="ats-bullets">
                      {result.suggestions.bulletIdeas.map((idea) => <li key={idea.skill}>{idea.template}</li>)}
                    </ul>
                  </article>
                )}
                <article>
                  <h4>Skills section, grouped the way recruiters scan</h4>
                  <ul className="ats-skill-groups">
                    {result.suggestions.skillsSection.map((group) => (
                      <li key={group.category}>
                        <strong>{group.category}:</strong>{" "}
                        {group.items.map((item, index) => (
                          <span key={item.term} className={item.have ? "ats-have" : "ats-add"}>{item.term}{item.have ? "" : " (add only if true)"}{index < group.items.length - 1 ? ", " : ""}</span>
                        ))}
                      </li>
                    ))}
                  </ul>
                </article>
              </div>
              {missingHard.length > 0 && <p className="ats-muted">Put each missing skill you really have in two places: the Skills section <em>and</em> a project or experience bullet that shows how you used it.</p>}
            </section>
          )}

          <section className="ats-card" aria-labelledby="ats-checks-title">
            <h3 id="ats-checks-title">Formatting &amp; content checks</h3>
            <div className="ats-check-groups">
              {CHECK_GROUPS.map(([group, label]) => {
                const checks = result.checks.filter((check) => check.group === group);
                if (!checks.length) return null;
                return (
                  <div key={group}>
                    <h4>{label} <span className="ats-muted">{checks.filter((check) => check.status === "pass").length}/{checks.length}</span></h4>
                    <ul className="ats-checks">
                      {checks.map((check) => (
                        <li key={check.id} className={`ats-check-${check.status}`}>
                          <StatusIcon status={check.status} />
                          <div><strong>{check.label}</strong><p>{check.detail}{check.fix ? ` ${check.fix}` : ""}</p></div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>

          {!user && (
            <aside className="ats-card ats-cta">
              <Sparkles size={20} aria-hidden="true" />
              <div><strong>Fix it faster with a free account.</strong><p>Save your resume, rebuild it in an ATS-friendly template, tailor it to each job, and practise the interview.</p></div>
              <Link className="primary-button" to="/register">Create free account <ArrowRight size={16} aria-hidden="true" /></Link>
            </aside>
          )}
        </section>
      )}
    </main>
  );
}
