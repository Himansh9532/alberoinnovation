import { useEffect, useMemo, useState } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../services/api-client.js";
import { RoleMatches } from "../explorer/RoleMatches.jsx";
import { useSavedResume } from "../resume/hooks/useResumeStore.js";
import { RESEARCH_LIBRARY_KEY } from "../research/research-utils.js";
import {
  ASSESSMENT_RESULTS_KEY,
  ATS_LAST_CHECK_KEY,
  INTERVIEW_RESULTS_KEY,
  RESUME_PROFILE_KEY,
  RESUME_TEXT_KEY,
  buildJourney,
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

/** Readiness score and closest roles. Loaded after first paint because the ATS engine is a large module. */
function useResumeInsight(resumeText) {
  const [insight, setInsight] = useState({ readiness: null, matches: [] });
  useEffect(() => {
    let cancelled = false;
    setInsight({ readiness: null, matches: [] });
    if (!resumeText.trim()) return undefined;
    const timer = window.setTimeout(() => {
      Promise.all([import("../../../../shared/ats/ats-engine.js"), import("../resume/services/career-match.js")])
        .then(([{ analyzeAts }, { rankRoles }]) => {
          if (!cancelled) setInsight({ readiness: analyzeAts({ resumeText }).score, matches: rankRoles(resumeText, 3) });
        })
        .catch(() => {
          // The dashboard works without the score and suggestions.
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [resumeText]);
  return insight;
}

export default function DashboardPage({ user }) {
  const [data, setData] = useState(() => readDashboardData(user));

  useEffect(() => {
    setData(readDashboardData(user));
  }, [user.id, user.email]);

  const plan = usePlanUsage(user);
  const resumeText = useSavedResume(user).text || data.resumeText;
  const hasResume = Boolean(resumeText.trim());
  const { readiness, matches } = useResumeInsight(resumeText);

  const summary = useMemo(() => summarizePractice(data.interviews, data.assessments), [data]);
  const recent = useMemo(() => recentActivity(data.interviews, data.assessments, 5), [data]);
  const weakArea = useMemo(() => findWeakArea(data.assessments), [data]);
  const action = nextBestAction({
    hasResume,
    hasAtsCheck: Boolean(data.atsLastCheck),
    interviewCount: summary.interviewCount,
    assessmentCount: summary.assessmentCount,
    weakArea,
  });
  const journey = buildJourney({ hasResume, readiness, atsLastCheck: data.atsLastCheck, practice: summary, actionId: action.id });
  const firstName = (typeof user.name === "string" && user.name.trim().split(/\s+/)[0]) || "there";
  const totalCompleted = summary.interviewCount + summary.assessmentCount;
  const glance = [
    summary.interviewCount > 0 && { label: "Interview average", value: `${summary.interviewAverage}%`, to: "/interview" },
    summary.assessmentCount > 0 && { label: "Assessment average", value: `${summary.assessmentAverage}%`, to: "/assessment" },
    data.libraryCount > 0 && { label: "Saved papers", value: data.libraryCount, to: "/research" },
    plan.status === "ready" && { label: "Plan", value: `${plan.usage.plan}${plan.usage.expiresAt ? ` until ${formatDate(plan.usage.expiresAt)}` : ""}`, to: "/pricing" },
    ...(plan.status === "ready" ? plan.usage.rows.map((row) => ({ label: `${row.label} left this month`, value: row.limit === 0 ? "Not included" : row.remaining })) : []),
  ].filter(Boolean);

  return (
    <main className="page-shell dash-page">
      <div className="wrap dash-wrap">
        <header className="dash-welcome">
          <h1>Welcome back, {firstName}.</h1>
          {matches.length > 0 && <p>Your resume reads closest to <Link to={`/domains?${new URLSearchParams({ field: matches[0].role.field, role: matches[0].role.id })}`}>{matches[0].role.title}</Link>.</p>}
        </header>

        <section className="dash-next crop" aria-labelledby="dash-next-title">
          <div className="dash-next-main">
            <div>
              <h2 id="dash-next-title">{action.title}</h2>
              <p>{action.description}</p>
            </div>
            <div className="dash-next-actions">
              <Link to={action.to} className="primary-button dash-button">{action.cta}</Link>
              {action.secondary && <Link to={action.secondary.to} className="secondary-button dash-button">{action.secondary.label}</Link>}
            </div>
          </div>
          <ol className="dash-journey" aria-label="Your path to applying">
            {journey.map((step) => (
              <li key={step.id} className={`${step.done ? "is-done" : ""}${step.current ? " is-current" : ""}`}>
                <Link to={step.to} aria-current={step.current ? "step" : undefined}>
                  <strong>{step.done && <Check size={15} aria-hidden="true" />}{step.label}{step.done && <span className="visually-hidden"> (done)</span>}</strong>
                  <small>{step.detail}</small>
                </Link>
              </li>
            ))}
          </ol>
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

        <RoleMatches id="dash-roles-title" matches={matches} title="Roles that fit your resume" action={<Link to="/domains" className="dash-text-link">Explore all careers</Link>} />

        <div className="dash-lower">
          <section className="dash-card" aria-labelledby="dash-activity-title">
            <div className="dash-section-head">
              <h2 id="dash-activity-title">Recent practice</h2>
              {totalCompleted > recent.length && <span className="dash-muted">Latest {recent.length} of {totalCompleted}</span>}
            </div>
            {recent.length ? (
              <ul className="dash-activity-list">
                {recent.map((item) => (
                  <li key={item.id}>
                    <Link to={item.to} className="dash-activity-item">
                      <span className="dash-activity-type">{item.typeLabel}</span>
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
              <p className="dash-empty">Finish a <Link to="/interview">mock interview</Link> or a <Link to="/assessment">skill assessment</Link> and your results will be listed here.</p>
            )}
          </section>

          <section className="dash-card" aria-labelledby="dash-glance-title">
            <div className="dash-section-head"><h2 id="dash-glance-title">At a glance</h2></div>
            {glance.length > 0 && (
              <dl className="dash-stats">
                {glance.map(({ label, value, to }) => <div key={label}><dt>{to ? <Link to={to}>{label}</Link> : label}</dt><dd>{value}</dd></div>)}
              </dl>
            )}
            {plan.status === "demo" && <p className="dash-detail">You're on a demo account. AI interviews, assessments and matched jobs need an account signed in with Google or Microsoft. <Link to="/pricing">See plans</Link></p>}
            {plan.status === "loading" && <p className="dash-detail" role="status">Loading your plan…</p>}
            {plan.status === "error" && <p className="dash-detail">{plan.message}</p>}
            {plan.status === "ready" && <p className="dash-muted">Credits reset on the 1st of every month.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}
