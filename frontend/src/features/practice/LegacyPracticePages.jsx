import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ClipboardList, History, Mic, PlayCircle } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { getCurrentUser } from "../../data/dashboardActivity";
import { useSavedResume } from "../resume/hooks/useResumeStore.js";
import { rankRoles } from "../resume/services/career-match.js";
import { roleActionLinks } from "../explorer/services/explorer-match.js";
import { SuggestedRoles } from "./SuggestedRoles.jsx";
import InterviewResultDetails from "../interview/components/InterviewResultDetails.jsx";
import AssessmentResultDetails from "../assessment/components/AssessmentResultDetails.jsx";
import { describeCredits, fetchPlanUsage } from "./services/practice-api.js";
import {
  ASSESSMENT_RESULTS_KEY,
  ASSESSMENT_SESSION_KEY,
  INTERVIEW_RECORDS_KEY,
  INTERVIEW_RESULTS_KEY,
  INTERVIEW_SESSION_KEY,
  clearSession,
  formatPracticeDate,
  getInterviewItems,
  getResultId,
  getRoundLabel,
  listOwnedResults,
  loadSession,
  normalizeEmail,
} from "./services/practice-records.js";
import "./practice.css";

// Practice hubs for signed-in users: /interview and /assessment.
// (File name kept because App.jsx lazy-loads InterviewPage and AssessmentPage from here.)

const HUBS = {
  interview: {
    title: "AI Interview",
    lead: "Practise a technical, HR, managerial or campus-placement round built from your resume. Every answer gets a score, feedback and a model answer.",
    startTo: "/interview/start",
    startLabel: "Start a new interview",
    resultsKey: INTERVIEW_RESULTS_KEY,
    sessionKey: INTERVIEW_SESSION_KEY,
    creditFeature: "interviews",
    icon: Mic,
    emptyTitle: "No interviews yet",
    emptyCopy: "Your completed interviews will appear here with their scores and question-by-question feedback.",
    steps: [
      "Pick a round and length. Your saved resume is already in use.",
      "Answer by speaking or typing. Skip or finish early any time.",
      "Review your score, feedback and model answers, then practise weak questions again.",
    ],
  },
  assessment: {
    title: "Skill Assessment",
    lead: "Take a 20-question multiple-choice test for your branch and domain. See a topic-wise breakdown and retake the questions you missed.",
    startTo: "/assessment/start",
    startLabel: "Start a new assessment",
    resultsKey: ASSESSMENT_RESULTS_KEY,
    sessionKey: ASSESSMENT_SESSION_KEY,
    creditFeature: "assessments",
    icon: ClipboardList,
    emptyTitle: "No assessments yet",
    emptyCopy: "Your completed assessments will appear here with scores, topic breakdowns and explanations.",
    steps: [
      "Check your branch, course and domain. We suggest them from your resume.",
      "Answer 20 AI-generated questions at your own pace: no webcam, no timer.",
      "See your topic-wise breakdown, explanations and retake the ones you got wrong.",
    ],
  },
};

function safeSessionStorage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readInterviewRecords() {
  try {
    const records = JSON.parse(window.localStorage.getItem(INTERVIEW_RECORDS_KEY) || "[]");
    return Array.isArray(records) ? records : [];
  } catch {
    return [];
  }
}

function resultTitle(kind, item) {
  if (kind === "interview") return `${item.jobTitle || item.domain || "Practice interview"}, ${getRoundLabel(item.roundType)}`;
  return [item.domain, item.course].filter(Boolean).join(", ") || "Skill assessment";
}

function scoreTone(score) {
  if (score >= 75) return "good";
  if (score >= 50) return "fair";
  return "low";
}

function CreditsPanel({ feature }) {
  const user = useMemo(() => getCurrentUser(), []);
  const isFirebaseUser = user?.authProvider === "firebase";
  const [state, setState] = useState({ loading: isFirebaseUser, text: "" });

  useEffect(() => {
    if (!isFirebaseUser) return undefined;
    let cancelled = false;
    fetchPlanUsage().then((usage) => {
      if (!cancelled) setState({ loading: false, text: describeCredits(usage, feature) });
    });
    return () => {
      cancelled = true;
    };
  }, [feature, isFirebaseUser]);

  return (
    <article className="practice-panel">
      <h2>Your plan</h2>
      {!isFirebaseUser ? (
        <p className="practice-hint">Plan credits appear here when you're signed in with an Albero Recruitment AI account. AI sessions need a signed-in account.</p>
      ) : state.loading ? (
        <p className="practice-hint" role="status">Checking your credits…</p>
      ) : (
        <p>{state.text || "Your plan credits couldn't be loaded right now."}</p>
      )}
      <p className="practice-hint">One credit covers a full session, including its AI feedback and retries.</p>
      <Link to="/pricing" className="practice-button practice-button-secondary">Plans &amp; billing</Link>
    </article>
  );
}

function ResultDetails({ kind, result }) {
  if (kind === "interview") {
    return <InterviewResultDetails result={result} items={getInterviewItems(result, readInterviewRecords())} />;
  }
  return <AssessmentResultDetails result={result} feedbackNotice="AI feedback wasn't saved for this attempt." />;
}

function PracticeHub({ kind, user: account }) {
  const hub = HUBS[kind];
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("session") || "";
  const user = useMemo(() => getCurrentUser(), []);
  const email = normalizeEmail(user?.email);
  const { text: resumeText } = useSavedResume(account);
  const matches = useMemo(() => rankRoles(resumeText, 3), [resumeText]);
  const [history, setHistory] = useState([]);
  const [unfinished, setUnfinished] = useState(null);

  useEffect(() => {
    let storage = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    setHistory(listOwnedResults(storage, hub.resultsKey, email));
    setUnfinished(loadSession(safeSessionStorage(), hub.sessionKey, email));
  }, [email, hub.resultsKey, hub.sessionKey]);

  useEffect(() => {
    if (selectedId) window.scrollTo({ top: 0 });
  }, [selectedId]);

  const selected = selectedId ? history.find((item) => getResultId(item) === selectedId) : null;
  const Icon = hub.icon;

  if (selectedId) {
    return (
      <main className="page-shell practice-page">
        <div className="practice-wrap">
          <button type="button" className="practice-back" onClick={() => setSearchParams({})}><ArrowLeft size={16} aria-hidden="true" /> All {kind === "interview" ? "interviews" : "assessments"}</button>
          {selected ? (
            <>
              <header className="practice-page-header">
                <h1>{resultTitle(kind, selected)}</h1>
                <p className="practice-context">{formatPracticeDate(selected.completedAt || selected.evaluatedAt)}</p>
                {selected.branch && <p className="practice-lead">{selected.branch}</p>}
              </header>
              <ResultDetails kind={kind} result={selected} />
            </>
          ) : (
            <section className="practice-panel">
              <h1>We couldn't find that session</h1>
              <p className="practice-hint">It may have been saved in another browser or under another account.</p>
            </section>
          )}
          <div className="practice-question-actions">
            <Link to={hub.startTo} className="practice-button practice-button-primary">{hub.startLabel}</Link>
          </div>
        </div>
      </main>
    );
  }

  const answeredCount = unfinished
    ? (unfinished.answers || []).filter((value) => (kind === "interview" ? Boolean(value) : value !== null)).length
    : 0;

  return (
    <main className="page-shell practice-page">
      <div className="practice-wrap">
        <header className="practice-hub-hero">
          <div>
            <h1>{hub.title}</h1>
            <p className="practice-lead">{hub.lead}</p>
          </div>
          <Link to={hub.startTo} className="practice-button practice-button-primary practice-button-large"><Icon size={18} aria-hidden="true" /> {hub.startLabel}</Link>
        </header>

        <SuggestedRoles title="Or start with a role close to your resume" matches={matches} linkFor={(role) => roleActionLinks(role)[kind]} />

        {unfinished && (
          <div className="practice-resume-banner" role="status">
            <div>
              <strong>{unfinished.stage === "pending" ? "Your last interview is waiting for its result" : `You have an unfinished ${kind}`}</strong>
              <span>{unfinished.domain}, {answeredCount} of {unfinished.questions.length} answered, saved in this browser tab</span>
            </div>
            <div className="practice-question-actions">
              <Link to={`${hub.startTo}?resume=1`} className="practice-button practice-button-primary"><PlayCircle size={16} aria-hidden="true" /> {unfinished.stage === "pending" ? "Get my result" : "Resume"}</Link>
              <button type="button" className="practice-button practice-button-ghost" onClick={() => { clearSession(safeSessionStorage(), hub.sessionKey); setUnfinished(null); }}>Discard</button>
            </div>
          </div>
        )}

        <div className="practice-hub-grid">
          <section className="practice-panel" aria-labelledby={`${kind}-history-title`}>
            <h2 id={`${kind}-history-title`}><History size={18} aria-hidden="true" /> Your history</h2>
            {history.length ? (
              <ul className="practice-history">
                {history.map((item) => (
                  <li key={getResultId(item)}>
                    <div className="practice-history-title">
                      <strong>{resultTitle(kind, item)}</strong>
                      <span>{formatPracticeDate(item.completedAt || item.evaluatedAt)}</span>
                    </div>
                    <span className={`practice-score-chip tone-${scoreTone(item.score)}`}>{item.score}/100</span>
                    {getResultId(item)
                      ? <Link to={`?session=${encodeURIComponent(getResultId(item))}`} className="practice-button practice-button-ghost">View details</Link>
                      : <span />}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="practice-empty">
                <strong>{hub.emptyTitle}</strong>
                <p>{hub.emptyCopy}</p>
              </div>
            )}
            <p className="practice-hint">History is stored in this browser on this device.</p>
          </section>

          <div className="practice-hub-side">
            <CreditsPanel feature={hub.creditFeature} />
            <article className="practice-panel">
              <h2>How it works</h2>
              <ol>
                {hub.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <p className="practice-hint">Scores and feedback are AI-generated practice guidance, not a hiring decision or certification.</p>
            </article>
          </div>
        </div>
      </div>
    </main>
  );
}

export function InterviewPage({ user }) {
  return <PracticeHub kind="interview" user={user} />;
}

export function AssessmentPage({ user }) {
  return <PracticeHub kind="assessment" user={user} />;
}
