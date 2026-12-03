// Local practice history + in-progress session helpers shared by the AI Interview and Skill
// Assessment features. Pure functions over a Storage-like object so they can be unit tested.

export const INTERVIEW_RESULTS_KEY = "skillai-interview-results";
export const ASSESSMENT_RESULTS_KEY = "skillai-assessment-results";
export const INTERVIEW_RECORDS_KEY = "skillai-interview-records";
export const INTERVIEW_SESSION_KEY = "skillai-interview-session";
export const ASSESSMENT_SESSION_KEY = "skillai-assessment-session";

const MAX_RESULTS = 50;
const MAX_DETAILED_RESULTS = 15;
const SESSION_VERSION = 1;
export const MIN_RESUME_TEXT_LENGTH = 80;

/** Interview length (minutes) → number of questions. Mirrors backend INTERVIEW_QUESTION_COUNTS. */
export const INTERVIEW_QUESTION_COUNTS = Object.freeze({ 5: 3, 10: 4, 15: 5, 20: 6, 30: 8 });
export const INTERVIEW_DURATIONS = Object.freeze([5, 10, 15, 20, 30]);

export const INTERVIEW_ROUNDS = Object.freeze([
  { id: "technical", label: "Technical", description: "Concepts, problem solving and your projects." },
  { id: "hr", label: "HR / Behavioural", description: "Motivation, teamwork and STAR-style stories." },
  { id: "managerial", label: "Managerial", description: "Situations, priorities and decision-making." },
  { id: "campus", label: "Campus placement", description: "Technical + HR mix in the style of TCS, Infosys or Wipro fresher interviews." },
]);

export function getRoundLabel(roundType) {
  return INTERVIEW_ROUNDS.find((round) => round.id === roundType)?.label || "Technical";
}

export function getQuestionCountForDuration(minutes) {
  return INTERVIEW_QUESTION_COUNTS[Number(minutes)] || 0;
}

export function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function readJson(storage, key, fallback) {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return fallback;
    const value = JSON.parse(raw);
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function readArray(storage, key) {
  const value = readJson(storage, key, []);
  return Array.isArray(value) ? value : [];
}

const resultDate = (item) => item?.completedAt || item?.evaluatedAt || "";
export const getResultId = (item) => item?.id || item?.sessionId || "";

/** Results owned by `email` (case-insensitive) with a numeric score, newest first. */
export function listOwnedResults(storage, key, email) {
  const owner = normalizeEmail(email);
  if (!owner) return [];
  return readArray(storage, key)
    .filter((item) => item && normalizeEmail(item.ownerEmail) === owner && Number.isFinite(item.score))
    .sort((first, second) => new Date(resultDate(second) || 0) - new Date(resultDate(first) || 0));
}

export function getPracticeHistory(storage, email) {
  return {
    interviews: listOwnedResults(storage, INTERVIEW_RESULTS_KEY, email),
    assessments: listOwnedResults(storage, ASSESSMENT_RESULTS_KEY, email),
  };
}

export function findOwnedResult(storage, key, email, id) {
  if (!id) return null;
  return listOwnedResults(storage, key, email).find((item) => getResultId(item) === id) || null;
}

/**
 * Inserts or replaces a result (matched by id/sessionId). Keeps the newest MAX_RESULTS entries and
 * strips the heavy per-question detail from all but the newest MAX_DETAILED_RESULTS so the list
 * stays well inside the localStorage quota.
 */
export function saveResult(storage, key, record) {
  const id = getResultId(record);
  const existing = readArray(storage, key).filter((item) => getResultId(item) !== id);
  const next = [record, ...existing]
    .sort((first, second) => new Date(resultDate(second) || 0) - new Date(resultDate(first) || 0))
    .slice(0, MAX_RESULTS)
    .map((item, index) => {
      if (index < MAX_DETAILED_RESULTS || (!item.items && !item.review)) return item;
      const { items, review, ...summary } = item;
      return { ...summary, detailsTrimmed: true };
    });
  storage.setItem(key, JSON.stringify(next));
  return next;
}

/** Number of saved interview answers that belong to `email`. */
export function countOwnedAnswers(records, email) {
  const owner = normalizeEmail(email);
  if (!owner || !Array.isArray(records)) return 0;
  return records.filter((record) => normalizeEmail(record?.ownerEmail) === owner).length;
}

/**
 * Per-question items for an interview result. New results store `items`; older ones are rebuilt
 * from the saved answer records and the evaluation's answerFeedback.
 */
export function getInterviewItems(result, answerRecords = []) {
  if (!result) return [];
  if (Array.isArray(result.items)) return result.items;
  const records = (Array.isArray(answerRecords) ? answerRecords : [])
    .filter((record) => record?.sessionId && record.sessionId === result.sessionId)
    .sort((first, second) => Number(String(first.id).split("-").at(-1)) - Number(String(second.id).split("-").at(-1)));
  return records.map((record, index) => {
    const feedback = result.answerFeedback?.find((item) => item.questionIndex === index) || result.answerFeedback?.[index];
    return {
      questionIndex: index,
      question: record.question,
      answer: record.answer || "",
      skipped: false,
      audioSaved: Boolean(record.audioSaved),
      audioId: record.id,
      score: Number.isFinite(feedback?.score) ? feedback.score : null,
      feedback: feedback?.feedback || "",
      modelAnswer: feedback?.modelAnswer || "",
    };
  });
}

// ---------------------------------------------------------------------------------------------
// In-progress sessions (sessionStorage) so a refresh does not lose a paid-for session.
// ---------------------------------------------------------------------------------------------
export function saveSession(storage, key, session) {
  try {
    storage?.setItem(key, JSON.stringify({ ...session, version: SESSION_VERSION, savedAt: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
}

export function loadSession(storage, key, email) {
  const session = readJson(storage, key, null);
  if (!session || session.version !== SESSION_VERSION) return null;
  if (!normalizeEmail(email) || normalizeEmail(session.ownerEmail) !== normalizeEmail(email)) return null;
  if (!Array.isArray(session.questions) || !session.questions.length) return null;
  return session;
}

export function clearSession(storage, key) {
  try {
    storage?.removeItem(key);
  } catch {
    // Storage can be unavailable (private mode); nothing to clear then.
  }
}

// ---------------------------------------------------------------------------------------------
// Assessment helpers
// ---------------------------------------------------------------------------------------------
export function buildTopicBreakdown(review) {
  const topics = new Map();
  (Array.isArray(review) ? review : []).forEach((item) => {
    const topic = (typeof item?.topic === "string" && item.topic.trim()) || "General";
    const entry = topics.get(topic) || { topic, correct: 0, total: 0 };
    entry.total += 1;
    if (item.selectedOption === item.correctOption) entry.correct += 1;
    topics.set(topic, entry);
  });
  return [...topics.values()]
    .map((entry) => ({ ...entry, percent: Math.round((entry.correct / entry.total) * 100) }))
    .sort((first, second) => first.percent - second.percent || second.total - first.total || first.topic.localeCompare(second.topic));
}

export function getWrongQuestions(review) {
  return (Array.isArray(review) ? review : []).filter((item) => item && item.selectedOption !== item.correctOption);
}

export function scoreLocalQuiz(questions, selections) {
  const correctCount = questions.filter((item, index) => selections[index] === item.correctOption).length;
  return {
    correctCount,
    totalQuestions: questions.length,
    score: questions.length ? Math.round((correctCount / questions.length) * 100) : 0,
  };
}

// ---------------------------------------------------------------------------------------------
// Interview helpers
// ---------------------------------------------------------------------------------------------
export function getResumeTextIssue(text) {
  const length = typeof text === "string" ? text.trim().length : 0;
  if (length >= MIN_RESUME_TEXT_LENGTH) return "";
  return length === 0
    ? "We couldn't find readable text in that resume. Try a text-based PDF, DOCX, or TXT file."
    : `We could only read ${length} characters from this resume — at least ${MIN_RESUME_TEXT_LENGTH} are needed to tailor your questions. Try a text-based PDF or DOCX with more detail.`;
}

/** Appends a speech transcript to text the candidate already typed. */
export function appendTranscript(typed, spoken) {
  const base = typeof typed === "string" ? typed.trimEnd() : "";
  const addition = typeof spoken === "string" ? spoken.trim() : "";
  if (!addition) return base;
  return base ? `${base} ${addition}` : addition;
}

/** Answers to send for evaluation: every question the candidate reached and answered or skipped. */
export function buildEvaluationAnswers(answers) {
  return (Array.isArray(answers) ? answers : [])
    .map((entry, questionIndex) => (entry ? { questionIndex, answer: entry.skipped ? "" : String(entry.answer || "") } : null))
    .filter(Boolean);
}

export function formatPracticeDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

/**
 * Setup prefill from `?branch=&domain=` links (e.g. from Career Explorer). Only values that exist in
 * the academic paths catalogue are accepted; anything else is ignored.
 */
export function getSetupPrefill(params, paths) {
  const get = (key) => (typeof params?.get === "function" ? params.get(key) : null);
  const branch = get("branch");
  const path = branch && Object.hasOwn(paths || {}, branch) ? paths[branch] : null;
  if (!path) return null;
  const domain = get("domain");
  return {
    branch,
    domain: domain && path.domains.includes(domain) ? domain : path.domains[0] || "",
    course: path.courses?.[0] || "",
  };
}
