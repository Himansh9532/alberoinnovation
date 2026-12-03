import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText, ListChecks, ShieldCheck, Sparkles, Target, Trash2 } from "lucide-react";
import { analyzeAts } from "../../../../../shared/ats/ats-engine.js";
import { validateResumeText } from "../../../../../shared/resume-validation.js";
import { friendlyApiError, requestResumeAI } from "../services/ai-client.js";
import { AiNotice, ApiError, AtsReport, Message, ResumeUpload } from "./ResumeShared.jsx";

const MAX_AI_CHARS = 12000;

function AiReview({ resumeText, enabled }) {
  const [state, setState] = useState({ loading: false, error: null, result: null });
  const tooLong = resumeText.length > MAX_AI_CHARS;
  const run = async () => {
    setState({ loading: true, error: null, result: null });
    try {
      setState({ loading: false, error: null, result: await requestResumeAI({ action: "analyze", resumeText }) });
    } catch (error) {
      setState({ loading: false, error: friendlyApiError(error, "The AI review could not be completed. Please try again."), result: null });
    }
  };
  return (
    <section className="rs-card" aria-labelledby="rs-ai-review-title">
      <div className="rs-card-head">
        <div>
          <span className="rs-eyebrow">AI writing coach</span>
          <h2 id="rs-ai-review-title">Get feedback on your wording</h2>
          <p>AI reads only the text above and suggests improvements. It can't verify your claims. Your text is sent to the AI provider only when you press the button.</p>
        </div>
        <button type="button" className="primary-button" onClick={() => void run()} disabled={!enabled || state.loading || tooLong}>
          <Sparkles size={16} aria-hidden="true" />{state.loading ? "Reviewing…" : "Review with AI"}
        </button>
      </div>
      <AiNotice enabled={enabled} />
      {tooLong && <Message tone="warning">AI review supports up to 12,000 characters. Shorten the resume to use it.</Message>}
      <ApiError error={state.error} />
      {state.result && (
        <div className="rs-ai-result">
          <span className="rs-guidance">AI guidance — check every point against your own experience</span>
          <p>{state.result.summary}</p>
          <div className="rs-two-col">
            <div><h3>Strengths in your text</h3><ul>{state.result.strengths.map((item, index) => <li key={index}><strong>{item.point}</strong> <span className="rs-muted">“{item.evidence}”</span></li>)}</ul></div>
            <div><h3>Ways to improve</h3><ul>{state.result.improvements.map((item, index) => <li key={index}><strong>{item.point}</strong> {item.suggestion}</li>)}</ul></div>
          </div>
        </div>
      )}
    </section>
  );
}

export function ResumeHub({ store }) {
  const { resumeText, extraction, cloudEnabled } = store;
  const validation = useMemo(() => (resumeText ? validateResumeText(resumeText) : null), [resumeText]);
  const analysis = useMemo(() => {
    if (!validation?.valid) return null;
    try {
      return analyzeAts({ resumeText, meta: extraction });
    } catch (error) {
      console.error("[resume-hub] ATS analysis failed", error);
      return null;
    }
  }, [resumeText, extraction, validation]);

  const resume = analysis?.resume;
  const hardSkills = resume ? resume.skills.filter((skill) => skill.category !== "soft").length : 0;

  return (
    <>
      <header className="rs-page-head">
        <div>
          <span className="rs-eyebrow">Resume</span>
          <h1>Resume Hub</h1>
          <p>Upload your resume to see its ATS readiness score, what an applicant tracking system reads, and what to fix first.</p>
        </div>
        <span className={`rs-pill${resumeText ? " rs-pill--ok" : ""}`}>{resumeText ? "Resume added" : "No resume yet"}</span>
      </header>

      {store.needsCloudConsent && (
        <section className="rs-card rs-card--accent" aria-label="Sync your resume">
          <h2>Save this resume to your account?</h2>
          <p>It's only in this browser right now. Syncing saves the resume text to your account so it's there on your other devices. Admins see storage size, not the contents.</p>
          <div className="rs-actions">
            <button type="button" className="primary-button" onClick={() => void store.acceptCloudSync()}>Save to my account</button>
            <button type="button" className="secondary-button" onClick={store.keepLocal}>Keep it on this device</button>
          </div>
        </section>
      )}

      <section className="rs-card rs-hub-upload" aria-labelledby="rs-upload-title">
        <div>
          <h2 id="rs-upload-title">{resumeText ? "Your resume" : "Start with your resume"}</h2>
          <p className="rs-privacy"><ShieldCheck size={15} aria-hidden="true" />{cloudEnabled
            ? "The file is read on this device. Its text is saved to your account so you can use it anywhere you sign in."
            : "The file is read on this device and its text is saved only in this browser."}</p>
          <div className="rs-actions">
            <Link to="/resume/builder" className="secondary-button"><ListChecks size={16} aria-hidden="true" />{resumeText ? "Edit in the builder" : "Build one instead"}</Link>
            {resumeText && <button type="button" className="rs-link-button rs-danger" onClick={() => { if (window.confirm("Remove your saved resume text?")) store.clearResume(); }}><Trash2 size={15} aria-hidden="true" />Remove resume</button>}
          </div>
        </div>
        <ResumeUpload hasResume={Boolean(resumeText)} onLoaded={(text, meta, fileName) => store.saveResumeText(text, meta, `${fileName} added (${text.split(/\s+/).filter(Boolean).length} words).`)} />
      </section>

      {resumeText && validation && !validation.valid && (
        <Message tone="error">{validation.error} Upload a different file or build your resume in the builder.</Message>
      )}

      {analysis && (
        <>
          {extraction.requiresOcr && <Message tone="warning">Part of this PDF has no selectable text (it may be scanned). An ATS can't read those parts — export a text-based PDF.</Message>}
          {extraction.multiColumn && <Message tone="warning">This PDF uses side-by-side columns. We read the left column first, then the right — many ATS don't, and mix the columns together. A single-column layout is safer.</Message>}

          <dl className="rs-facts" aria-label="What we read from your resume">
            <div><dt>Words</dt><dd>{resume.wordCount.toLocaleString("en-IN")}</dd></div>
            <div><dt>Sections recognised</dt><dd>{resume.sectionNames.length}</dd></div>
            <div><dt>Hard skills recognised</dt><dd>{hardSkills}</dd></div>
            <div><dt>Email / phone</dt><dd>{resume.contact.email ? "Email ✓" : "No email"} · {resume.contact.phone ? "Phone ✓" : "No phone"}</dd></div>
          </dl>

          <section className="rs-card" aria-labelledby="rs-readiness-title">
            <div className="rs-card-head">
              <div>
                <h2 id="rs-readiness-title">ATS readiness</h2>
                <p>Checks how well an applicant tracking system can read your resume, before comparing it with any job.</p>
              </div>
              <div className="rs-actions">
                <Link to="/ats-checker" className="secondary-button"><FileText size={16} aria-hidden="true" />Full ATS check</Link>
                <Link to="/resume/match-tailor" className="primary-button"><Target size={16} aria-hidden="true" />Tailor to a job <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            </div>
            <AtsReport result={analysis} title="ATS readiness score" />
          </section>

          <details className="rs-card rs-details">
            <summary>See the text an ATS reads from your file</summary>
            <p className="rs-muted">If a heading or line is missing or jumbled here, an ATS sees the same problem. Fix it in the original file.</p>
            <pre className="rs-pre">{resumeText}</pre>
          </details>

          <AiReview resumeText={resumeText} enabled={cloudEnabled} />
        </>
      )}

      {!resumeText && (
        <section className="rs-card rs-empty">
          <h2>What you'll get</h2>
          <ul className="rs-checklist">
            <li>An ATS readiness score with every point explained</li>
            <li>The exact text an ATS extracts from your PDF or DOCX</li>
            <li>A prioritised list of fixes — format, sections, wording</li>
            <li>Job-specific matching in <Link to="/resume/match-tailor">Tailor to a Job</Link></li>
          </ul>
        </section>
      )}
    </>
  );
}
