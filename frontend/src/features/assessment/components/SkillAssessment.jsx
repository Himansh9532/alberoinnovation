import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { academicPaths } from "../../../data/academic-paths";
import { getCurrentUserEmail } from "../../../data/dashboardActivity";
import UpgradeModal from "../../../components/shared/UpgradeModal.jsx";
import ConfirmDialog from "../../practice/ConfirmDialog.jsx";
import { SuggestedRoles, usePracticeStart } from "../../practice/SuggestedRoles.jsx";
import { savePracticeSetup } from "../../practice/services/practice-setup.js";
import { useSavedResume } from "../../resume/hooks/useResumeStore.js";
import { studyPathForRole } from "../../resume/services/career-match.js";
import AssessmentResultDetails from "./AssessmentResultDetails.jsx";
import { postPractice } from "../../practice/services/practice-api.js";
import {
  ASSESSMENT_RESULTS_KEY,
  ASSESSMENT_SESSION_KEY,
  clearSession,
  loadSession,
  saveResult,
  saveSession,
} from "../../practice/services/practice-records.js";
import "../../practice/practice.css";
import "../assessment.css";

const QUESTION_COUNT = 20;
const letter = (index) => String.fromCharCode(65 + index);
const safeSessionStorage = () => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

function Notice({ notice }) {
  if (!notice) return null;
  return (
    <p className="practice-notice" role="alert">
      {notice.message}
      {notice.code === "AUTH_REQUIRED" && <> <Link to="/login">Sign in</Link></>}
    </p>
  );
}

export default function SkillAssessment({ user }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [stage, setStage] = useState("setup");
  const { text: resumeText } = useSavedResume(user);
  const { matches, start } = usePracticeStart(user, resumeText);
  // Until the candidate picks something, the path follows the link, the last choice or the resume.
  const [chosenPath, setChosenPath] = useState(null);
  const { branch, course, domain } = chosenPath || start;
  const [questions, setQuestions] = useState([]);
  const [token, setToken] = useState("");
  const [answers, setAnswers] = useState([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState(null);
  const [feedbackNotice, setFeedbackNotice] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRetryingFeedback, setIsRetryingFeedback] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [resumable, setResumable] = useState(null);
  const abortRef = useRef(null);
  const ownerEmail = getCurrentUserEmail();

  const restoreSession = useCallback((session) => {
    setChosenPath({ branch: session.branch, course: session.course, domain: session.domain });
    setQuestions(session.questions);
    setToken(session.token);
    setAnswers(Array.isArray(session.answers) && session.answers.length === session.questions.length ? session.answers : Array(session.questions.length).fill(null));
    setQuestionIndex(Math.min(Math.max(0, session.questionIndex || 0), session.questions.length - 1));
    setResumable(null);
    setNotice(null);
    setStage("quiz");
  }, []);

  useEffect(() => {
    const session = loadSession(safeSessionStorage(), ASSESSMENT_SESSION_KEY, ownerEmail);
    if (!session) return;
    if (searchParams.get("resume") === "1") restoreSession(session);
    else setResumable(session);
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the in-progress quiz in this tab so a refresh doesn't lose a paid-for attempt.
  useEffect(() => {
    if (stage !== "quiz" && stage !== "submitting") return;
    saveSession(safeSessionStorage(), ASSESSMENT_SESSION_KEY, { ownerEmail, token, questions, answers, questionIndex, branch, course, domain });
  }, [stage, ownerEmail, token, questions, answers, questionIndex, branch, course, domain]);

  useEffect(() => {
    if (stage !== "quiz" && stage !== "submitting") return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [stage]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const updateBranch = (event) => {
    const selectedBranch = event.target.value;
    const path = academicPaths[selectedBranch];
    setChosenPath({ branch: selectedBranch, course: path?.courses[0] || "", domain: path?.domains[0] || "" });
  };

  const startAssessment = async (event) => {
    event.preventDefault();
    if (!branch || !course || !domain) {
      setNotice({ message: "Choose your branch, course and domain to begin." });
      return;
    }
    setNotice(null);
    setShowUpgrade(false);
    setIsGenerating(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const response = await postPractice("/api/skill-assessment", { action: "assessment-generate", branch, course, domain, questionCount: QUESTION_COUNT }, { signal: controller.signal, timeoutMs: 40000 });
    abortRef.current = null;
    setIsGenerating(false);
    if (!response.ok) {
      if (response.code === "QUOTA_EXHAUSTED") setShowUpgrade(true);
      else setNotice(response.code === "CANCELLED" ? { message: "Cancelled. You have not been charged." } : response);
      return;
    }
    const generated = response.data;
    if (
      typeof generated.assessmentToken !== "string"
      || !Array.isArray(generated.questions)
      || generated.questions.length !== QUESTION_COUNT
      || generated.questions.some((item) => !item || typeof item.question !== "string" || !Array.isArray(item.options) || item.options.length !== 4)
    ) {
      setNotice({ message: "The assessment came back incomplete. Please try again." });
      return;
    }
    try {
      savePracticeSetup(window.localStorage, ownerEmail, { branch, course, domain });
    } catch {
      // Remembering the choice is a convenience only.
    }
    setChosenPath({ branch, course, domain });
    setQuestions(generated.questions);
    setToken(generated.assessmentToken);
    setAnswers(Array(generated.questions.length).fill(null));
    setQuestionIndex(0);
    setResult(null);
    setResumable(null);
    setStage("quiz");
  };

  const discardSession = () => {
    clearSession(safeSessionStorage(), ASSESSMENT_SESSION_KEY);
    setResumable(null);
  };

  const submitAssessment = async () => {
    setConfirm(null);
    setStage("submitting");
    setNotice(null);
    const controller = new AbortController();
    abortRef.current = controller;
    const response = await postPractice("/api/skill-assessment", { action: "assessment-evaluate", assessmentToken: token, selections: answers }, { signal: controller.signal, timeoutMs: 40000 });
    abortRef.current = null;
    const evaluation = response.data?.result;
    if (!response.ok || !evaluation || !Array.isArray(evaluation.review)) {
      setStage("quiz");
      setNotice(response.ok ? { message: "Your answers couldn't be scored just now. Please submit again." } : { ...response, message: `${response.message} Your answers are saved. Submit again when ready.` });
      return;
    }
    const record = {
      id: `assessment-${window.crypto?.randomUUID?.() || Date.now()}`,
      ownerEmail,
      branch,
      course,
      domain,
      score: evaluation.score,
      correctCount: evaluation.correctCount,
      totalQuestions: evaluation.totalQuestions,
      completedAt: new Date().toISOString(),
      review: evaluation.review.map(({ question, options, selectedOption, correctOption, explanation, topic }) => ({ question, options, selectedOption, correctOption, explanation, topic })),
      aiFeedback: evaluation.aiFeedback || null,
    };
    try {
      saveResult(window.localStorage, ASSESSMENT_RESULTS_KEY, record);
    } catch {
      setNotice({ message: "Your result is ready, but this browser couldn't save it to your history." });
    }
    clearSession(safeSessionStorage(), ASSESSMENT_SESSION_KEY);
    setFeedbackNotice(evaluation.aiError || "");
    setResult(record);
    setStage("result");
  };

  const retryFeedback = async () => {
    setIsRetryingFeedback(true);
    const response = await postPractice("/api/skill-assessment", { action: "assessment-evaluate", assessmentToken: token, selections: answers }, { timeoutMs: 40000 });
    setIsRetryingFeedback(false);
    const aiFeedback = response.data?.result?.aiFeedback;
    if (!response.ok || !aiFeedback) {
      setFeedbackNotice(response.ok ? response.data?.result?.aiError || "AI feedback still isn't available. Please try again later." : response.message);
      return;
    }
    const updated = { ...result, aiFeedback };
    setResult(updated);
    setFeedbackNotice("");
    try {
      saveResult(window.localStorage, ASSESSMENT_RESULTS_KEY, updated);
    } catch {
      // The on-screen result is still correct; history keeps the earlier copy.
    }
  };

  const restartAssessment = () => {
    setQuestions([]);
    setAnswers([]);
    setResult(null);
    setToken("");
    setQuestionIndex(0);
    setNotice(null);
    setFeedbackNotice("");
    setStage("setup");
  };

  const chooseAnswer = (optionIndex) => {
    setAnswers((current) => current.map((answer, index) => (index === questionIndex ? optionIndex : answer)));
  };

  const exitDialog = (
    <ConfirmDialog
      open={confirm === "exit"}
      title="Leave this assessment?"
      onClose={() => setConfirm(null)}
      actions={[
        { label: "Keep going", tone: "primary", onClick: () => setConfirm(null) },
        { label: "Leave and resume later", onClick: () => navigate("/assessment") },
      ]}
    >
      <p>This assessment has already used a practice credit. Your answers so far are saved in this browser tab, so you can resume from the Skill Assessment page.</p>
    </ConfirmDialog>
  );

  if (stage === "setup") {
    const path = academicPaths[branch];
    return (
      <main className="page-shell practice-page">
        <div className="practice-wrap practice-narrow">
          <Link to="/assessment" className="practice-back"><ArrowLeft size={16} aria-hidden="true" /> Back to Skill Assessment</Link>
          {resumable && (
            <div className="practice-resume-banner" role="status">
              <div><strong>You have an unfinished assessment</strong><span>{resumable.domain}, {resumable.answers?.filter((value) => value !== null).length || 0} of {resumable.questions.length} answered</span></div>
              <div className="practice-question-actions">
                <button type="button" className="practice-button practice-button-primary" onClick={() => restoreSession(resumable)}>Resume</button>
                <button type="button" className="practice-button practice-button-ghost" onClick={discardSession}>Discard</button>
              </div>
            </div>
          )}
          <section className="practice-card crop">
            <h1>Set up your assessment</h1>
            <p className="practice-lead">{QUESTION_COUNT} multiple-choice questions for your field, then your score, a topic-wise breakdown and explanations.</p>
            <form className="practice-form" onSubmit={startAssessment}>
              <SuggestedRoles matches={matches} selected={{ branch, domain }} onPick={(role) => setChosenPath(studyPathForRole(role, resumeText))} />
              <label className="practice-field">
                <span>Branch / stream</span>
                <select value={branch} onChange={updateBranch} required>
                  <option value="">Choose your branch</option>
                  {Object.keys(academicPaths).map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="practice-field">
                <span>Course</span>
                <select value={course} onChange={(event) => setChosenPath({ branch, course: event.target.value, domain })} disabled={!branch} required>
                  <option value="">Choose your course</option>
                  {(path?.courses || []).map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="practice-field">
                <span>Assessment domain</span>
                <select value={domain} onChange={(event) => setChosenPath({ branch, course, domain: event.target.value })} disabled={!branch} required>
                  <option value="">Choose your domain</option>
                  {(path?.domains || []).map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <ul className="practice-facts">
                <li>About 20 to 25 minutes, no timer</li>
                <li>Uses 1 practice credit; AI feedback retries are free</li>
              </ul>
              <Notice notice={notice} />
              <div className="practice-question-actions">
                <button type="submit" className="practice-button practice-button-primary practice-button-large" disabled={isGenerating}>
                  {isGenerating ? <><LoaderCircle className="practice-spin" size={17} aria-hidden="true" /> Creating your questions…</> : <>Start assessment</>}
                </button>
                {isGenerating && <button type="button" className="practice-button practice-button-ghost" onClick={() => abortRef.current?.abort()}>Cancel</button>}
              </div>
              <p className="practice-hint"><Sparkles size={14} aria-hidden="true" /> Questions and feedback are AI-generated learning guidance, not a certified test. Your credit is only used once your questions are ready.</p>
            </form>
          </section>
        </div>
        {showUpgrade && <UpgradeModal feature="skill assessments" onClose={() => setShowUpgrade(false)} />}
      </main>
    );
  }

  if (stage === "quiz" || stage === "submitting") {
    const currentQuestion = questions[questionIndex];
    const answeredCount = answers.filter((value) => value !== null).length;
    const isLastQuestion = questionIndex === questions.length - 1;
    const submitting = stage === "submitting";
    return (
      <main className="page-shell practice-page">
        <div className="practice-wrap practice-narrow">
          <div className="practice-session-top">
            <button type="button" className="practice-back" onClick={() => setConfirm("exit")}><ArrowLeft size={16} aria-hidden="true" /> Exit assessment</button>
            <span>{branch} <span aria-hidden="true">/</span> {domain}</span>
          </div>
          <section className="practice-card crop assessment-quiz">
            <div className="practice-progress-label"><span>Question {questionIndex + 1} of {questions.length}</span><span>{answeredCount} answered</span></div>
            <div className="practice-progress" aria-hidden="true"><span style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }} /></div>
            <h1 className="assessment-question">{currentQuestion.question}</h1>
            {currentQuestion.topic && <p className="practice-context">Topic: {currentQuestion.topic}</p>}
            <div className="practice-options" role="radiogroup" aria-label={`Answers for question ${questionIndex + 1}`}>
              {currentQuestion.options.map((option, optionIndex) => (
                <button key={`${optionIndex}-${option}`} type="button" role="radio" aria-checked={answers[questionIndex] === optionIndex} className={`practice-option${answers[questionIndex] === optionIndex ? " selected" : ""}`} onClick={() => chooseAnswer(optionIndex)} disabled={submitting}>
                  <span className="practice-option-letter">{letter(optionIndex)}</span><span>{option}</span>
                  {answers[questionIndex] === optionIndex && <Check size={17} aria-hidden="true" />}
                </button>
              ))}
            </div>
            <Notice notice={notice} />
            <div className="practice-question-actions practice-spread">
              <button type="button" className="practice-button practice-button-secondary" onClick={() => setQuestionIndex((current) => current - 1)} disabled={questionIndex === 0 || submitting}>Previous</button>
              {isLastQuestion ? (
                <button type="button" className="practice-button practice-button-primary" onClick={() => (answeredCount < questions.length ? setConfirm("submit") : submitAssessment())} disabled={answers[questionIndex] === null || submitting}>
                  {submitting ? <><LoaderCircle className="practice-spin" size={16} aria-hidden="true" /> Scoring your answers…</> : <>Submit assessment <Check size={16} aria-hidden="true" /></>}
                </button>
              ) : (
                <button type="button" className="practice-button practice-button-primary" onClick={() => setQuestionIndex((current) => current + 1)} disabled={answers[questionIndex] === null}>Next question</button>
              )}
            </div>
            {submitting && <button type="button" className="practice-button practice-button-ghost" onClick={() => abortRef.current?.abort()}>Cancel</button>}
          </section>
        </div>
        {exitDialog}
        <ConfirmDialog
          open={confirm === "submit"}
          title="Submit with unanswered questions?"
          onClose={() => setConfirm(null)}
          actions={[
            { label: "Go back", tone: "primary", onClick: () => setConfirm(null) },
            { label: "Submit anyway", onClick: submitAssessment },
          ]}
        >
          <p>{questions.length - answeredCount} question{questions.length - answeredCount === 1 ? " is" : "s are"} unanswered and will be marked incorrect.</p>
        </ConfirmDialog>
      </main>
    );
  }

  return (
    <main className="page-shell practice-page">
      <div className="practice-wrap">
        <Link to="/assessment" className="practice-back"><ArrowLeft size={16} aria-hidden="true" /> Back to Skill Assessment</Link>
        <header className="practice-page-header">
          <h1>Your {domain} result</h1>
          <p className="practice-lead">{branch}, {course}, {result.totalQuestions} questions. Saved to your practice history on this device.</p>
        </header>
        <Notice notice={notice} />
        <AssessmentResultDetails result={result} onRetryFeedback={retryFeedback} isRetryingFeedback={isRetryingFeedback} feedbackNotice={feedbackNotice} />
        <div className="practice-question-actions">
          <Link to="/assessment" className="practice-button practice-button-secondary">See all my assessments</Link>
          <button type="button" className="practice-button practice-button-primary" onClick={restartAssessment}><RotateCcw size={16} aria-hidden="true" /> Take another assessment</button>
        </div>
      </div>
    </main>
  );
}
