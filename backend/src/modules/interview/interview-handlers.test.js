import assert from "node:assert/strict";
import test from "node:test";
import {
  createPracticeHandlers,
  getInterviewQuestionCount,
  openPracticeToken,
} from "./interview-api.js";

// Handler behaviour with a mocked Gemini fetch and mocked plan/auth dependencies.

const SECRET = "test-secret";
const RESUME = "Priya Verma, B.Tech Computer Science, built a library management system in Java with MySQL and led a college hackathon team of four.";
let clientCounter = 0;

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(body) {
      this.body = body;
    },
  };
}

function geminiReply(value) {
  return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] }) };
}

function createHarness(replies, overrides = {}) {
  const calls = { fetch: [], assert: 0, consume: [] };
  const queue = [...replies];
  const handlers = createPracticeHandlers({
    getApiKey: () => "test-key",
    tokenSecret: SECRET,
    authenticate: async () => ({ uid: "user-1" }),
    assertUsage: async () => {
      calls.assert += 1;
      return { uid: "user-1" };
    },
    consumeUsage: async (request, feature, options) => {
      calls.consume.push({ feature, options });
    },
    fetchImpl: async (url, init) => {
      calls.fetch.push({ url, body: JSON.parse(init.body) });
      const next = queue.length > 1 ? queue.shift() : queue[0];
      return typeof next === "function" ? next(init) : next;
    },
    ...overrides,
  });
  return { handlers, calls };
}

async function send(handler, body) {
  const response = createResponse();
  clientCounter += 1;
  await handler({ method: "POST", headers: {}, body: JSON.stringify(body), socket: { remoteAddress: `mock-client-${clientCounter}` } }, response);
  return { status: response.statusCode, body: JSON.parse(response.body) };
}

const questionsFor = (count) => Array.from({ length: count }, (_, index) => `Question number ${index + 1}: tell me about your library project?`);
const interviewRequest = (extra = {}) => ({
  action: "questions", branch: "Engineering", domain: "Software", durationMinutes: 10, resumeText: RESUME, ...extra,
});

test("question count scales with interview length", () => {
  assert.deepEqual([5, 10, 15, 20, 30].map(getInterviewQuestionCount), [3, 4, 5, 6, 8]);
  assert.equal(getInterviewQuestionCount(12), 0);
});

test("interview generation charges only after valid questions and returns a sealed session", async () => {
  const { handlers, calls } = createHarness([geminiReply({ questions: questionsFor(6) })]);
  const { status, body } = await send(handlers.interview, interviewRequest({ durationMinutes: 20, roundType: "campus" }));
  assert.equal(status, 200);
  assert.equal(body.questions.length, 6);
  assert.equal(calls.assert, 1);
  assert.deepEqual(calls.consume.map((item) => item.feature), ["interviews"]);
  assert.match(calls.fetch[0].body.contents[0].parts[0].text, /campus placement/i);
  const session = openPracticeToken(body.sessionToken, SECRET);
  assert.equal(session.kind, "interview");
  assert.equal(session.uid, "user-1");
  assert.equal(session.roundType, "campus");
  assert.deepEqual(session.questions, body.questions);
  assert.equal(openPracticeToken(body.sessionToken, "other-secret"), null);
});

test("interview generation rejects unknown round types and short resumes before calling the AI", async () => {
  const { handlers, calls } = createHarness([geminiReply({ questions: questionsFor(4) })]);
  assert.equal((await send(handlers.interview, interviewRequest({ roundType: "ceo-round" }))).status, 400);
  assert.equal((await send(handlers.interview, interviewRequest({ resumeText: "too short" }))).status, 400);
  assert.equal(calls.fetch.length, 0);
});

test("a job description shapes the questions and is validated", async () => {
  const jobDescription = "Data Analyst at Acme. Requirements: SQL, Power BI and clear communication with stakeholders.";
  const { handlers, calls } = createHarness([geminiReply({ questions: questionsFor(4) })]);
  const { status } = await send(handlers.interview, interviewRequest({ jobTitle: "Data Analyst", jobDescription }));
  assert.equal(status, 200);
  const sent = JSON.stringify(calls.fetch[0].body);
  assert.match(sent, /<job>/);
  assert.match(sent, /Title: Data Analyst/);
  assert.match(sent, /Power BI/);

  const plain = createHarness([geminiReply({ questions: questionsFor(4) })]);
  await send(plain.handlers.interview, interviewRequest());
  assert.doesNotMatch(JSON.stringify(plain.calls.fetch[0].body), /<job>/);

  const rejected = createHarness([geminiReply({ questions: questionsFor(4) })]);
  assert.equal((await send(rejected.handlers.interview, interviewRequest({ jobDescription: "short" }))).status, 400);
  assert.equal((await send(rejected.handlers.interview, interviewRequest({ jobTitle: "x".repeat(121), jobDescription }))).status, 400);
  assert.equal(rejected.calls.fetch.length, 0);
});

test("Gemini failures and malformed output are not charged", async () => {
  const busy = createHarness([{ ok: false, status: 503, json: async () => ({ error: { message: "overloaded" } }) }]);
  const failed = await send(busy.handlers.interview, interviewRequest());
  assert.equal(failed.status, 503);
  assert.match(failed.body.error, /not been charged/);
  assert.equal(busy.calls.consume.length, 0);

  const malformed = createHarness([geminiReply({ questions: questionsFor(2) })]);
  const incomplete = await send(malformed.handlers.interview, interviewRequest());
  assert.equal(incomplete.status, 502);
  assert.equal(malformed.calls.consume.length, 0);

  const unreadable = createHarness([{ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: "not json" }] } }] }) }]);
  const garbled = await send(unreadable.handlers.interview, interviewRequest());
  assert.equal(garbled.status, 502);
  assert.equal(unreadable.calls.consume.length, 0);

  const keyRejected = createHarness([{ ok: false, status: 403, json: async () => ({}) }]);
  const rejected = await send(keyRejected.handlers.interview, interviewRequest());
  assert.equal(rejected.status, 503);
  assert.doesNotMatch(rejected.body.error, /API key|server|configuration/i);
});

test("the Gemini fallback chain stops at the overall deadline", async () => {
  const hanging = (init) => new Promise((resolve, reject) => {
    init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "TimeoutError" })));
  });
  const { handlers, calls } = createHarness([hanging], { deadlineMs: 3200 });
  const started = Date.now();
  const { status } = await send(handlers.interview, interviewRequest());
  assert.equal(status, 503);
  assert.ok(Date.now() - started < 6000);
  assert.equal(calls.fetch.length, 1);
  assert.equal(calls.consume.length, 0);
});

test("interview evaluation uses a schema that defines score, never charges, and returns model answers", async () => {
  const generation = createHarness([geminiReply({ questions: questionsFor(4) })]);
  const generated = await send(generation.handlers.interview, interviewRequest({ roundType: "hr" }));

  const report = {
    score: 71,
    summary: "You gave relevant examples and explained your project clearly overall.",
    strengths: ["Clear project explanation", "Good teamwork example", "Honest reflection"],
    improvements: ["Quantify your results", "Use the STAR structure", "Keep answers concise"],
    answerFeedback: [
      { questionIndex: 0, score: 80, feedback: "Strong, specific opening answer.", modelAnswer: "Situation: ... Task: ... Action: ... Result: ..." },
      { questionIndex: 2, score: 40, feedback: "This question was skipped.", modelAnswer: "Situation: [your project] ..." },
    ],
  };
  const { handlers, calls } = createHarness([geminiReply(report)]);
  const { status, body } = await send(handlers.interview, {
    action: "evaluate",
    sessionToken: generated.body.sessionToken,
    answers: [{ questionIndex: 2, answer: "" }, { questionIndex: 0, answer: "I led a hackathon team of four." }],
  });
  assert.equal(status, 200);
  const schema = calls.fetch[0].body.generationConfig.responseSchema;
  for (const field of schema.required) assert.ok(schema.properties[field], `${field} must be defined in properties`);
  assert.equal(calls.fetch[0].body.generationConfig.temperature, 0.2);
  assert.match(calls.fetch[0].body.contents[0].parts[0].text, /STAR/);
  assert.equal(body.result.score, 71);
  assert.deepEqual(body.result.answerFeedback.map((item) => item.questionIndex), [0, 2]);
  assert.match(body.result.answerFeedback[0].modelAnswer, /Situation/);
  assert.equal(calls.consume.length, 0);
  assert.equal(calls.assert, 0);

  // A malformed evaluation is a retryable 502, still without a charge.
  const broken = createHarness([geminiReply({ summary: "short" })]);
  const retry = await send(broken.handlers.interview, {
    action: "evaluate", sessionToken: generated.body.sessionToken, answers: [{ questionIndex: 0, answer: "Hello" }],
  });
  assert.equal(retry.status, 502);
  assert.equal(broken.calls.consume.length, 0);
});

test("interview evaluation rejects tampered, foreign or expired session tokens", async () => {
  const { handlers } = createHarness([geminiReply({})]);
  const tampered = await send(handlers.interview, {
    action: "evaluate", sessionToken: "x".repeat(80), answers: [{ questionIndex: 0, answer: "Hello" }],
  });
  assert.equal(tampered.status, 410);
  assert.equal(tampered.body.code, "SESSION_INVALID");

  const generation = createHarness([geminiReply({ questions: questionsFor(4) })]);
  const generated = await send(generation.handlers.interview, interviewRequest());
  const otherUser = createHarness([geminiReply({})], { authenticate: async () => ({ uid: "user-2" }) });
  assert.equal((await send(otherUser.handlers.interview, {
    action: "evaluate", sessionToken: generated.body.sessionToken, answers: [{ questionIndex: 0, answer: "Hello" }],
  })).status, 410);
  const later = createHarness([geminiReply({})], { now: () => Date.now() + 13 * 60 * 60 * 1000 });
  const expired = await send(later.handlers.interview, {
    action: "evaluate", sessionToken: generated.body.sessionToken, answers: [{ questionIndex: 0, answer: "Hello" }],
  });
  assert.equal(expired.status, 410);
  assert.match(expired.body.error, /expired/);
});

test("assessment answer key stays server-side and scoring ignores client claims", async () => {
  const questions = Array.from({ length: 20 }, (_, index) => ({
    question: `Which statement about topic ${index} is correct?`,
    options: ["Option A", "Option B", "Option C", "Option D"],
    correctOption: index % 4,
    explanation: "Because this is the defined behaviour.",
    topic: index < 10 ? "Data structures" : "Databases",
  }));
  const generation = createHarness([geminiReply({ questions })]);
  const generated = await send(generation.handlers.assessment, {
    action: "assessment-generate", branch: "Engineering", course: "B.Tech CSE", domain: "Software", questionCount: 20,
  });
  assert.equal(generated.status, 200);
  assert.deepEqual(generation.calls.consume.map((item) => item.feature), ["assessments"]);
  assert.ok(generated.body.questions.every((item) => !("correctOption" in item) && !("explanation" in item)));
  assert.doesNotMatch(JSON.stringify(generated.body), /defined behaviour/);
  assert.equal(generated.body.questions[12].topic, "Databases");

  // AI feedback fails, but the deterministic score and review still come back.
  const evaluation = createHarness([{ ok: false, status: 400, json: async () => ({}) }]);
  const selections = questions.map((item, index) => (index < 15 ? item.correctOption : (item.correctOption + 1) % 4));
  const { status, body } = await send(evaluation.handlers.assessment, {
    action: "assessment-evaluate",
    assessmentToken: generated.body.assessmentToken,
    selections,
    answers: questions.map((item) => ({ ...item, correctOption: 0 })),
  });
  assert.equal(status, 200);
  assert.equal(body.result.correctCount, 15);
  assert.equal(body.result.score, 75);
  assert.equal(body.result.aiFeedback, null);
  assert.match(body.result.aiError, /retry/);
  assert.equal(body.result.review[19].correctOption, 3);
  assert.equal(evaluation.calls.consume.length, 0);

  // Successful feedback.
  const feedback = createHarness([geminiReply({
    summary: "You are strong on data structures and need more database practice.",
    strengths: ["Good grasp of arrays", "Solid stack basics", "Careful reading"],
    improvements: ["Revise SQL joins", "Practise normalisation", "Review indexes"],
  })]);
  const withFeedback = await send(feedback.handlers.assessment, {
    action: "assessment-evaluate", assessmentToken: generated.body.assessmentToken, selections,
  });
  assert.equal(withFeedback.body.result.aiFeedback.strengths.length, 3);
  assert.equal(feedback.calls.fetch[0].body.generationConfig.temperature, 0.2);
});
