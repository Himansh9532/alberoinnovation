import assert from "node:assert/strict";
import test from "node:test";
import {
  ASSESSMENT_RESULTS_KEY,
  INTERVIEW_RESULTS_KEY,
  INTERVIEW_SESSION_KEY,
  appendTranscript,
  buildEvaluationAnswers,
  buildTopicBreakdown,
  clearSession,
  countOwnedAnswers,
  findOwnedResult,
  getInterviewItems,
  getPracticeHistory,
  getQuestionCountForDuration,
  getResumeTextIssue,
  getWrongQuestions,
  loadSession,
  saveResult,
  saveSession,
  scoreLocalQuiz,
} from "./practice-records.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

test("history is filtered by owner case-insensitively and sorted newest first", () => {
  const storage = memoryStorage({
    [INTERVIEW_RESULTS_KEY]: JSON.stringify([
      { sessionId: "a", ownerEmail: "Student@SkillAI.com", score: 60, evaluatedAt: "2026-01-01T00:00:00Z" },
      { sessionId: "b", ownerEmail: "student@skillai.com", score: 80, evaluatedAt: "2026-02-01T00:00:00Z" },
      { sessionId: "c", ownerEmail: "someone@else.com", score: 90, evaluatedAt: "2026-03-01T00:00:00Z" },
      { sessionId: "d", ownerEmail: "student@skillai.com", evaluatedAt: "2026-03-01T00:00:00Z" },
    ]),
    [ASSESSMENT_RESULTS_KEY]: "not json",
  });
  const history = getPracticeHistory(storage, " STUDENT@skillai.com ");
  assert.deepEqual(history.interviews.map((item) => item.sessionId), ["b", "a"]);
  assert.deepEqual(history.assessments, []);
  assert.equal(findOwnedResult(storage, INTERVIEW_RESULTS_KEY, "student@skillai.com", "c"), null);
  assert.equal(findOwnedResult(storage, INTERVIEW_RESULTS_KEY, "student@skillai.com", "a").score, 60);
});

test("saveResult replaces by id and trims old per-question detail", () => {
  const storage = memoryStorage();
  for (let index = 0; index < 20; index += 1) {
    saveResult(storage, ASSESSMENT_RESULTS_KEY, {
      id: `assessment-${index}`, ownerEmail: "a@b.in", score: index, completedAt: new Date(2026, 0, index + 1).toISOString(), review: [{ question: "q" }],
    });
  }
  saveResult(storage, ASSESSMENT_RESULTS_KEY, { id: "assessment-19", ownerEmail: "a@b.in", score: 99, completedAt: new Date(2026, 0, 20).toISOString(), review: [] });
  const saved = JSON.parse(storage.getItem(ASSESSMENT_RESULTS_KEY));
  assert.equal(saved.length, 20);
  assert.equal(saved[0].score, 99);
  assert.ok(Array.isArray(saved[14].review));
  assert.equal(saved[15].review, undefined);
  assert.equal(saved[15].detailsTrimmed, true);
});

test("sessions round-trip only for their owner", () => {
  const storage = memoryStorage();
  saveSession(storage, INTERVIEW_SESSION_KEY, { ownerEmail: "Me@x.in", questions: ["Q1"], questionIndex: 0 });
  assert.equal(loadSession(storage, INTERVIEW_SESSION_KEY, "me@x.in").questions[0], "Q1");
  assert.equal(loadSession(storage, INTERVIEW_SESSION_KEY, "other@x.in"), null);
  clearSession(storage, INTERVIEW_SESSION_KEY);
  assert.equal(loadSession(storage, INTERVIEW_SESSION_KEY, "me@x.in"), null);
});

test("answer counts only include the current account", () => {
  assert.equal(countOwnedAnswers([{ ownerEmail: "A@b.in" }, { ownerEmail: "a@b.in" }, { ownerEmail: "c@d.in" }], "a@B.in"), 2);
  assert.equal(countOwnedAnswers(null, "a@b.in"), 0);
});

test("legacy interview results are rebuilt from saved answers", () => {
  const items = getInterviewItems(
    { sessionId: "s1", answerFeedback: [{ questionIndex: 0, score: 70, feedback: "Good" }, { questionIndex: 1, score: 30, feedback: "Thin" }] },
    [
      { id: "s1-1", sessionId: "s1", question: "Second?", answer: "" , audioSaved: true },
      { id: "s1-0", sessionId: "s1", question: "First?", answer: "Answer one" },
      { id: "s2-0", sessionId: "s2", question: "Other", answer: "x" },
    ],
  );
  assert.deepEqual(items.map((item) => [item.question, item.score]), [["First?", 70], ["Second?", 30]]);
  assert.equal(items[1].audioSaved, true);
  assert.deepEqual(getInterviewItems({ items: [{ question: "Q" }] }), [{ question: "Q" }]);
});

test("question count scales with interview length", () => {
  assert.deepEqual([5, 10, 15, 20, 30].map(getQuestionCountForDuration), [3, 4, 5, 6, 8]);
});

test("topic breakdown, wrong questions and local retake scoring", () => {
  const review = [
    { topic: "SQL", selectedOption: 1, correctOption: 1 },
    { topic: "SQL", selectedOption: 0, correctOption: 1 },
    { topic: "Arrays", selectedOption: 2, correctOption: 2 },
    { topic: "", selectedOption: null, correctOption: 3 },
  ];
  assert.deepEqual(buildTopicBreakdown(review), [
    { topic: "General", correct: 0, total: 1, percent: 0 },
    { topic: "SQL", correct: 1, total: 2, percent: 50 },
    { topic: "Arrays", correct: 1, total: 1, percent: 100 },
  ]);
  const wrong = getWrongQuestions(review);
  assert.equal(wrong.length, 2);
  assert.deepEqual(scoreLocalQuiz(wrong, [1, 0]), { correctCount: 1, totalQuestions: 2, score: 50 });
});

test("resume text must meet the server minimum", () => {
  assert.match(getResumeTextIssue("short resume"), /12 characters/);
  assert.match(getResumeTextIssue("   "), /couldn't find readable text/);
  assert.equal(getResumeTextIssue("x".repeat(80)), "");
});

test("speech transcripts append to typed text", () => {
  assert.equal(appendTranscript("I built a parser.", "It used recursion"), "I built a parser. It used recursion");
  assert.equal(appendTranscript("", " hello "), "hello");
  assert.equal(appendTranscript("typed ", ""), "typed");
});

test("evaluation answers include answered and skipped questions only", () => {
  assert.deepEqual(buildEvaluationAnswers([{ answer: "A" }, { skipped: true, answer: "draft" }, null, { answer: "" }]), [
    { questionIndex: 0, answer: "A" },
    { questionIndex: 1, answer: "" },
    { questionIndex: 3, answer: "" },
  ]);
});

test("setup prefill only accepts catalogue values", async () => {
  const { getSetupPrefill } = await import("./practice-records.js");
  const paths = { "Computer Science & IT": { courses: ["BCA"], domains: ["Web Development", "Data Science"] } };
  assert.deepEqual(getSetupPrefill(new URLSearchParams("branch=Computer+Science+%26+IT&domain=Data+Science&role=Analyst"), paths), { branch: "Computer Science & IT", domain: "Data Science", course: "BCA" });
  assert.equal(getSetupPrefill(new URLSearchParams("branch=Unknown&domain=Data+Science"), paths), null);
  assert.equal(getSetupPrefill(new URLSearchParams("branch=Computer+Science+%26+IT&domain=<script>"), paths).domain, "Web Development");
  assert.equal(getSetupPrefill(new URLSearchParams("branch=toString"), paths), null);
});
