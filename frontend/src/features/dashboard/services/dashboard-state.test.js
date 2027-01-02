import test from "node:test";
import assert from "node:assert/strict";
import {
  countLibraryItems,
  describeUsage,
  explorerLinkForDomain,
  findWeakArea,
  buildJourney,
  nextBestAction,
  parseActivityStore,
  parseAtsLastCheck,
  readResumeText,
  recentActivity,
  summarizePractice,
} from "./dashboard-state.js";

const interviewsJson = JSON.stringify([
  { sessionId: "a", ownerEmail: "Student@SkillAI.com ", domain: "Data Science", score: 64.6666, evaluatedAt: "2026-11-02T10:00:00Z" },
  { sessionId: "b", ownerEmail: "other@example.com", domain: "Finance", score: 90, evaluatedAt: "2026-11-03T10:00:00Z" },
  { sessionId: "c", ownerEmail: "student@skillai.com", score: "not a number", evaluatedAt: "2026-11-04T10:00:00Z" },
  null,
  { sessionId: "d", ownerEmail: "student@skillai.com", domain: "Software Development", score: 81, evaluatedAt: "2026-11-05T10:00:00Z", extraField: { nested: true } },
]);

test("activity store: case-insensitive owner match, rounding, newest first", () => {
  const { items, error } = parseActivityStore(interviewsJson, "student@skillai.com", "interview");
  assert.equal(error, false);
  assert.deepEqual(items.map((item) => item.id), ["interview-d", "interview-a"]);
  assert.equal(items[1].score, 65);
  assert.equal(items[1].title, "Data Science interview");
  assert.equal(items[0].to, "/interview");
});

test("a corrupt store reports an error without throwing", () => {
  assert.deepEqual(parseActivityStore("{not json", "a@b.c", "interview"), { items: [], error: true });
  assert.deepEqual(parseActivityStore("{\"a\":1}", "a@b.c", "assessment"), { items: [], error: true });
  assert.deepEqual(parseActivityStore(null, "a@b.c", "assessment"), { items: [], error: false });
  assert.deepEqual(parseActivityStore("[]", "", "assessment"), { items: [], error: false });
});

test("assessment titles, scores clamped, summary averages rounded", () => {
  const assessments = parseActivityStore(JSON.stringify([
    { id: "x", ownerEmail: "a@b.c", course: "BCA", score: 66.4, completedAt: "2026-10-01T00:00:00Z" },
    { id: "y", ownerEmail: "a@b.c", domain: "Finance", score: 140, completedAt: "2026-10-02T00:00:00Z" },
  ]), "A@B.C", "assessment").items;
  assert.equal(assessments[0].score, 100);
  assert.equal(assessments[1].title, "BCA assessment");
  const summary = summarizePractice([], assessments);
  assert.equal(summary.assessmentAverage, 83);
  assert.equal(summary.interviewAverage, null);
  assert.equal(summary.lastDate, "2026-10-02T00:00:00.000Z");
});

test("recent activity merges both kinds and limits the list", () => {
  const interviews = parseActivityStore(interviewsJson, "student@skillai.com", "interview").items;
  const assessments = [{ id: "z", kind: "assessment", score: 50, date: "2026-11-10T00:00:00.000Z" }];
  const recent = recentActivity(interviews, assessments, 2);
  assert.deepEqual(recent.map((item) => item.id), ["z", "interview-d"]);
});

test("weak area uses the latest score per domain and links to the explorer", () => {
  const assessments = [
    { domain: "Data Science", branch: "Computer Science & IT", title: "Data Science assessment", score: 40, date: "2026-01-01T00:00:00Z" },
    { domain: "Data Science", branch: "Computer Science & IT", title: "Data Science assessment", score: 75, date: "2026-02-01T00:00:00Z" },
    { domain: "Finance", branch: "Business & Management", title: "Finance assessment", score: 55, date: "2026-02-01T00:00:00Z" },
  ];
  const weak = findWeakArea(assessments);
  assert.equal(weak.label, "Finance");
  assert.equal(weak.score, 55);
  assert.match(weak.to, /^\/domains\?field=business&role=/);
  assert.equal(findWeakArea([{ domain: "Finance", score: 80, date: null, title: "x" }]), null);
  assert.equal(explorerLinkForDomain("Unknown Domain"), "/resources?q=Unknown+Domain");
});

test("next best action follows the priority order", () => {
  const base = { hasResume: true, hasAtsCheck: true, interviewCount: 1, assessmentCount: 1, weakArea: null };
  assert.equal(nextBestAction({ ...base, hasResume: false }).id, "resume");
  assert.equal(nextBestAction({ ...base, hasResume: false }).to, "/resume/dashboard");
  assert.equal(nextBestAction({ ...base, hasAtsCheck: false }).to, "/ats-checker");
  assert.equal(nextBestAction({ ...base, interviewCount: 0 }).id, "interview");
  const weak = nextBestAction({ ...base, weakArea: { label: "Finance", score: 40, to: "/domains?field=business" } });
  assert.equal(weak.id, "weak-area");
  assert.equal(weak.to, "/domains?field=business");
  assert.equal(nextBestAction({ ...base, assessmentCount: 0 }).id, "assessment");
  assert.equal(nextBestAction(base).id, "apply");
});

test("resume text: scoped plain text, JSON-wrapped text, or profile fallback", () => {
  assert.equal(readResumeText({ scopedText: "Plain resume" }), "Plain resume");
  assert.equal(readResumeText({ scopedText: JSON.stringify({ text: "Wrapped" }) }), "Wrapped");
  assert.equal(readResumeText({ scopedText: "", profileText: JSON.stringify({ resumeText: "From profile" }) }), "From profile");
  assert.equal(readResumeText({ scopedText: null, profileText: "{broken" }), "");
});

test("ATS last check and library count are read defensively", () => {
  assert.deepEqual(parseAtsLastCheck(JSON.stringify({ score: 71.6, jobTitle: "Data Analyst", checkedAt: "2026-11-01T00:00:00Z" })), { score: 72, jobTitle: "Data Analyst", checkedAt: "2026-11-01T00:00:00.000Z" });
  assert.equal(parseAtsLastCheck("nope"), null);
  assert.equal(countLibraryItems(JSON.stringify([{ id: 1 }, { id: 2 }, null])), 2);
  assert.equal(countLibraryItems("{bad"), null);
  assert.equal(countLibraryItems(null), 0);
});

test("usage payload becomes display rows", () => {
  const usage = describeUsage({ plan: "plus", expiresAt: "2026-12-31T00:00:00Z", usage: { interviews: { used: 2, limit: 5 }, assessments: { used: 0, limit: 5 }, research: { used: 1, limit: 10 } } });
  assert.equal(usage.plan, "Plus");
  assert.deepEqual(usage.rows[0], { label: "AI interviews", used: 2, limit: 5, remaining: 3 });
  assert.equal(describeUsage({ error: "x" }), null);
});

test("journey shows what is done and where the user is now", () => {
  const practice = { interviewCount: 0, assessmentCount: 0 };
  const fresh = buildJourney({ hasResume: false, readiness: null, atsLastCheck: null, practice, actionId: "resume" });
  assert.deepEqual(fresh.map((step) => step.done), [false, false, false, false]);
  assert.equal(fresh.find((step) => step.current).id, "resume");
  const later = buildJourney({ hasResume: true, readiness: 87, atsLastCheck: { score: 72, jobTitle: "Data Analyst" }, practice: { interviewCount: 1, assessmentCount: 0 }, actionId: "weak-area" });
  assert.deepEqual(later.map((step) => step.detail), ["ATS readiness 87/100", "72/100 for Data Analyst", "1 session done", "Tailored resume and prep"]);
  assert.equal(later.find((step) => step.current).id, "practise");
});
