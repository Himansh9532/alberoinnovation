import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookMarked, ClipboardCheck, Compass, CreditCard, FileText, Mic, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../services/api-client.js";
import { RESEARCH_LIBRARY_KEY } from "../research/research-utils.js";
import {
  ASSESSMENT_RESULTS_KEY,
  ATS_LAST_CHECK_KEY,
  INTERVIEW_RESULTS_KEY,
  RESUME_PROFILE_KEY,
  RESUME_TEXT_KEY,
  countLibraryItems,
  describeUsage,
  findWeakArea,
  formatDate,
  nextBestAction,
  parseActivityStore,
  parseAtsLastCheck,
  readResumeText,
  recentActivity,
  summarizePractice,
} from "./services/dashboard-state.js";
import "./dashboard.css";

function safeGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readDashboardData(user) {
  const scope = encodeURIComponent(user.id ?? "");
  const interviews = parseActivityStore(safeGet(INTERVIEW_RESULTS_KEY), user.email, "interview");
  const assessments = parseActivityStore(safeGet(ASSESSMENT_RESULTS_KEY), user.email, "assessment");
  return {
    interviews: interviews.items,
    assessments: assessments.items,
    unreadable: [interviews.error && "interview", assessments.error && "assessment"].filter(Boolean),
    resumeText: readResumeText({ scopedText: safeGet(`${RESUME_TEXT_KEY}:${scope}`), profileText: safeGet(`${RESUME_PROFILE_KEY}:${scope}`) }),
    atsLastCheck: parseAtsLastCheck(safeGet(`${ATS_LAST_CHECK_KEY}:${scope}`)),
    libraryCount: countLibraryItems(safeGet(RESEARCH_LIBRARY_KEY)),
  };
}

async function readJsonSafely(response) {
  if (!(response.headers.get("content-type") || "").includes("application/json")) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function usePlanUsage(user) {
  const isFullAccount = user?.authProvider === "firebase";
  const [state, setState] = useState({ status: isFullAccount ? "loading" : "demo", usage: null, message: "" });

  useEffect(() => {
    if (!isFullAccount) {
      setState({ status: "demo", usage: null, message: "" });
      return undefined;
    }
    let cancelled = false;
    setState({ status: "loading", usage: null, message: "" });
    (async () => {
      try {
        const response = await apiRequest("/api/billing/usage");
        const payload = await readJsonSafely(response);
        if (cancelled) return;
        const usage = response.ok ? describeUsage(payload) : null;
        if (usage) {
          setState({ status: "ready", usage, message: "" });
        } else if (payload?.code === "AUTH_REQUIRED" || response.status === 401) {
          setState({ status: "error", usage: null, message: "Sign in again to see your plan and credits." });
        } else {
          setState({ status: "error", usage: null, message: "Your plan details are unavailable right now. Please try again later." });
        }
      } catch {
        if (!cancelled) setState({ status: "error", usage: null, message: "Your plan details are unavailable right now. Please try again later." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isFullAccount]);

  return state;
}

function useAtsReadiness(resumeText) {
  const [readiness, setReadiness] = useState({ status: resumeText ? "loading" : "none", score: null });
  useEffect(() => {
    if (!resumeText.trim()) {
      setReadiness({ status: "none", score: null });
      return undefined;
    }
    let cancelled = false;
    setReadiness({ status: "loading", score: null });
    // Loaded lazily so the dashboard paints before the ATS engine is parsed and run.
    const timer = window.setTimeout(() => {
      import("../../../../shared/ats/ats-engine.js")
        .then(({ analyzeAts }) => {
          if (cancelled) return;
          const result = analyzeAts({ resumeText });
          setReadiness({ status: "ready", score: result.score, verdict: result.verdict });
        })
        .catch(() => {
          if (!cancelled) setReadiness({ status: "error", score: null });
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [resumeText]);
  return readiness;
}

function StatusCard({ icon: Icon, title, to, linkLabel, children }) {
  return (
    <section className="dash-card dash-status" aria-labelledby={`dash-status-${title.replace(/\W+/g, "-").toLowerCase()}`}>
      <div className="dash-status-head">
        <span className="dash-status-icon" aria-hidden="true"><Icon size={18} /></span>
        <h2 id={`dash-status-${title.replace(/\W+/g, "-").toLowerCase()}`}>{title}</h2>
      </div>
      <div className="dash-status-body">{children}</div>
      {to && <Link to={to} className="dash-text-link">{linkLabel} <ArrowRight size={15} aria-hidden="true" /></Link>}
    </section>
  );
}

export default function DashboardPage({ user }) {
  const [data, setData] = useState(() => readDashboardData(user));

  useEffect(() => {
    setData(readDashboardData(user));
  }, [user.id, user.email]);

  const plan = usePlanUsage(user);
  const readiness = useAtsReadiness(data.resumeText);

  const summary = useMemo(() => summarizePractice(data.interviews, data.assessments), [data]);
  const recent = useMemo(() => recentActivity(data.interviews, data.assessments, 5), [data]);
  const weakArea = useMemo(() => findWeakArea(data.assessments), [data]);
  const resumeWords = data.resumeText.trim() ? data.resumeText.trim().split(/\s+/).length : 0;
  const action = nextBestAction({
    hasResume: resumeWords > 0,
    hasAtsCheck: Boolean(data.atsLastCheck),
    interviewCount: summary.interviewCount,
    assessmentCount: summary.assessmentCount,
    weakArea,
  });
  const firstName = (typeof user.name === "string" && user.name.trim().split(/\s+/)[0]) || "there";
  const totalCompleted = summary.interviewCount + summary.assessmentCount;

  return (
    <main className="page-shell dash-page">
      <div className="wrap dash-wrap">
        <header className="dash-welcome">
          <div className="dash-welcome-copy">
            <span className="dash-eyebrow">Your career workspace</span>
            <h1>Welcome back, {firstName}.</h1>
            <p>Here is where your resume, practice and plans stand today — and the one thing worth doing next.</p>
          </div>
        </header>

        <section className="dash-card dash-next" aria-labelledby="dash-next-title">
          <span className="dash-eyebrow">Next best step</span>
          <h2 id="dash-next-title">{action.title}</h2>
          <p>{action.description}</p>
          <div className="dash-next-actions">
            <Link to={action.to} className="primary-button dash-button">{action.cta} <ArrowRight size={16} aria-hidden="true" /></Link>
            {action.secondary && <Link to={action.secondary.to} className="secondary-button dash-button">{action.secondary.label}</Link>}
          </div>
        </section>

        {data.unreadable.length > 0 && (
          <div className="dash-alert" role="alert">
            <TriangleAlert size={17} aria-hidden="true" />
            <span>
              Some saved {data.unreadable.length === 2 ? "interview and assessment" : data.unreadable[0]} results on this device could not be read, so they are not shown.
              {" "}Everything else below is up to date.
            </span>
          </div>
        )}

        <div className="dash-status-grid">
          <StatusCard icon={FileText} title="Resume" to={resumeWords ? "/ats-checker" : "/resume/dashboard"} linkLabel={resumeWords ? "Check against a job" : "Add your resume"}>
            {resumeWords ? (
              <>
                <p className="dash-figure"><strong>{resumeWords.toLocaleString("en-IN")}</strong> words saved</p>
                <p className="dash-detail">
                  ATS readiness:{" "}
                  {readiness.status === "ready" ? <strong>{readiness.score}/100</strong> : readiness.status === "loading" ? "calculating…" : "not available"}
                </p>
                {data.atsLastCheck && (
                  <p className="dash-detail">
                    Last job check{data.atsLastCheck.jobTitle ? ` (${data.atsLastCheck.jobTitle})` : ""}: {data.atsLastCheck.score !== null ? `${data.atsLastCheck.score}/100` : "done"}
                    {data.atsLastCheck.checkedAt ? ` · ${formatDate(data.atsLastCheck.checkedAt)}` : ""}
                  </p>
                )}
                <p className="dash-note">Readiness is a general format and content estimate, not a match to any job.</p>
              </>
            ) : (
              <p className="dash-detail">No resume saved yet. Upload a PDF/DOCX or build one in the Resume Builder.</p>
            )}
          </StatusCard>

          <StatusCard icon={Mic} title="Practice" to="/interview" linkLabel="Go to AI Interview">
            <dl className="dash-stats">
              <div><dt>Interviews</dt><dd>{summary.interviewCount}</dd></div>
              <div><dt>Interview avg.</dt><dd>{summary.interviewAverage === null ? "—" : `${summary.interviewAverage}%`}</dd></div>
              <div><dt>Assessments</dt><dd>{summary.assessmentCount}</dd></div>
              <div><dt>Assessment avg.</dt><dd>{summary.assessmentAverage === null ? "—" : `${summary.assessmentAverage}%`}</dd></div>
            </dl>
            <p className="dash-detail">{summary.lastDate ? `Last practice: ${formatDate(summary.lastDate)}` : "No practice sessions yet."}</p>
          </StatusCard>

          <StatusCard icon={CreditCard} title="Plan & credits" to="/pricing" linkLabel={plan.status === "demo" ? "See plans" : "Plans & billing"}>
            {plan.status === "demo" && (
              <>
                <p className="dash-figure"><strong>Demo account</strong></p>
                <p className="dash-detail">AI features need a full account. Resume tools, the ATS checker and Career Explorer work here without one.</p>
              </>
            )}
            {plan.status === "loading" && <p className="dash-detail" role="status">Loading your plan…</p>}
            {plan.status === "error" && <p className="dash-detail">{plan.message}</p>}
            {plan.status === "ready" && (
              <>
                <p className="dash-figure"><strong>{plan.usage.plan}</strong> plan{plan.usage.expiresAt ? ` · until ${formatDate(plan.usage.expiresAt)}` : ""}</p>
                <ul className="dash-usage">
                  {plan.usage.rows.map((row) => (
                    <li key={row.label}>
                      <span>{row.label}</span>
                      <strong>{row.limit === 0 ? "Not included" : `${row.used} of ${row.limit} used`}</strong>
                    </li>
                  ))}
                </ul>
                <p className="dash-note">Credits reset on the 1st of every month.</p>
              </>
            )}
          </StatusCard>

          <StatusCard icon={BookMarked} title="Research library" to="/research" linkLabel="Open Research Papers">
            {data.libraryCount === null ? (
              <p className="dash-detail">Your saved papers on this device could not be read.</p>
            ) : (
              <>
                <p className="dash-figure"><strong>{data.libraryCount}</strong> {data.libraryCount === 1 ? "paper" : "papers"} saved</p>
                <p className="dash-detail">{data.libraryCount ? "Saved in this browser." : "Save papers while you search and they will appear here."}</p>
              </>
            )}
          </StatusCard>
        </div>

        <div className="dash-lower">
          <section className="dash-card dash-activity" aria-labelledby="dash-activity-title">
            <div className="dash-section-head">
              <h2 id="dash-activity-title">Recent activity</h2>
              {totalCompleted > 0 && <span className="dash-muted">{totalCompleted} completed · showing {recent.length}</span>}
            </div>
            {recent.length ? (
              <ul className="dash-activity-list">
                {recent.map((item) => (
                  <li key={item.id}>
                    <Link to={item.to} className="dash-activity-item">
                      <span className={`dash-activity-type dash-type-${item.kind}`}>{item.typeLabel}</span>
                      <span className="dash-activity-copy">
                        <strong>{item.title}</strong>
                        <small>{item.date ? formatDate(item.date) : "Date unavailable"}</small>
                      </span>
                      <span className="dash-activity-score">{item.score}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dash-empty">Finish a mock interview or a skill assessment and your results will be listed here.</p>
            )}
            <div className="dash-view-all">
              <Link to="/interview" className="dash-text-link">All interviews <ArrowRight size={15} aria-hidden="true" /></Link>
              <Link to="/assessment" className="dash-text-link">All assessments <ArrowRight size={15} aria-hidden="true" /></Link>
            </div>
          </section>

          <section className="dash-card dash-shortcuts" aria-labelledby="dash-shortcuts-title">
            <h2 id="dash-shortcuts-title">Plan your career</h2>
            <Link to="/domains" className="dash-shortcut">
              <Compass size={18} aria-hidden="true" />
              <span><strong>Career Explorer</strong><small>Pick a role, compare it with your resume, get a roadmap.</small></span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/assessment" className="dash-shortcut">
              <ClipboardCheck size={18} aria-hidden="true" />
              <span><strong>Skill Assessment</strong><small>Find the topics you need to revise.</small></span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/resources" className="dash-shortcut">
              <BookMarked size={18} aria-hidden="true" />
              <span><strong>Learning Resources</strong><small>Free courses, practice and aptitude prep.</small></span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>
        </div>
      </div>
    </main>
  );
}
