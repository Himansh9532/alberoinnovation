/**
 * Dashboard state: read stored practice activity defensively, summarise it and
 * decide the single "next best action". Pure functions — the page passes in the
 * raw localStorage strings so a corrupt store can never break the whole page.
 */

import { ROLES } from "../../explorer/career-data.js";

export const INTERVIEW_RESULTS_KEY = "skillai-interview-results";
export const ASSESSMENT_RESULTS_KEY = "skillai-assessment-results";
export const RESUME_TEXT_KEY = "skillai-resume-text";
export const RESUME_PROFILE_KEY = "skillai-resume-profile";
/** Written by the ATS checker after a check: { score, jobTitle, checkedAt }. Read defensively. */
export const ATS_LAST_CHECK_KEY = "skillai-ats-last-check";
export const LOW_SCORE_THRESHOLD = 60;

export const normalizeEmail = (value) => (typeof value === "string" ? value.trim().toLowerCase() : "");

const clampScore = (value) => Math.max(0, Math.min(100, value));

function validDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function cleanLabel(value) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : "";
}

/**
 * Parse one activity store (interviews or assessments).
 * @returns {{ items: Array, error: boolean }} error=true when the store exists but is unreadable.
 */
export function parseActivityStore(serialized, email, kind) {
  if (!serialized) return { items: [], error: false };
  let parsed;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return { items: [], error: true };
  }
  if (!Array.isArray(parsed)) return { items: [], error: true };
  const owner = normalizeEmail(email);
  if (!owner) return { items: [], error: false };

  const items = parsed
    .filter((item) => item && typeof item === "object" && normalizeEmail(item.ownerEmail) === owner)
    .map((item, index) => {
      const score = Number(item.score);
      if (!Number.isFinite(score)) return null;
      const domain = cleanLabel(item.domain);
      const branch = cleanLabel(item.branch);
      if (kind === "interview") {
        const date = validDate(item.evaluatedAt || item.completedAt);
        return {
          id: `interview-${cleanLabel(item.sessionId) || date || index}`,
          kind: "interview",
          typeLabel: "Interview",
          title: domain ? `${domain} interview` : "Practice interview",
          domain,
          branch,
          score: Math.round(clampScore(score)),
          date,
          to: "/interview",
        };
      }
      const date = validDate(item.completedAt || item.evaluatedAt);
      const subject = domain || cleanLabel(item.course);
      return {
        id: cleanLabel(item.id) || `assessment-${date || index}`,
        kind: "assessment",
        typeLabel: "Assessment",
        title: subject ? `${subject} assessment` : "Skill assessment",
        domain,
        branch,
        score: Math.round(clampScore(score)),
        date,
        to: "/assessment",
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  return { items, error: false };
}

export function averageScore(items) {
  if (!items.length) return null;
  return Math.round(items.reduce((total, item) => total + item.score, 0) / items.length);
}

export function summarizePractice(interviews, assessments) {
  const all = [...interviews, ...assessments].filter((item) => item.date);
  const last = all.sort((a, b) => new Date(b.date) - new Date(a.date))[0];
  return {
    interviewCount: interviews.length,
    assessmentCount: assessments.length,
    interviewAverage: averageScore(interviews),
    assessmentAverage: averageScore(assessments),
    lastDate: last?.date || null,
  };
}

export function recentActivity(interviews, assessments, limit = 5) {
  return [...interviews, ...assessments]
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, limit);
}

/** The weakest domain, judged on the latest assessment in each domain. */
export function findWeakArea(assessments, threshold = LOW_SCORE_THRESHOLD) {
  const latestByDomain = new Map();
  for (const item of assessments) {
    const key = item.domain || item.title;
    const current = latestByDomain.get(key);
    if (!current || new Date(item.date || 0) > new Date(current.date || 0)) latestByDomain.set(key, item);
  }
  const weak = [...latestByDomain.values()].filter((item) => item.score < threshold).sort((a, b) => a.score - b.score)[0];
  if (!weak) return null;
  const label = weak.domain || weak.title.replace(/ assessment$/, "");
  return { label, score: weak.score, to: explorerLinkForDomain(weak.domain, weak.branch) };
}

/** Where to go to improve an assessment domain: a matching Career Explorer role, else resources. */
export function explorerLinkForDomain(domain, branch = "") {
  if (!domain) return "/resources";
  const role = ROLES.find((item) => item.interview.domain === domain && (!branch || item.interview.branch === branch))
    || ROLES.find((item) => item.interview.domain === domain);
  if (role) return `/domains?${new URLSearchParams({ field: role.field, role: role.id }).toString()}`;
  return `/resources?${new URLSearchParams({ q: domain }).toString()}`;
}

/** Resume text from the user-scoped key (as the Resume Hub writes it), else the profile copy. */
export function readResumeText({ scopedText, profileText }) {
  const fromValue = (value) => {
    if (typeof value !== "string" || !value.trim()) return "";
    const trimmed = value.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("\"")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === "string") return parsed;
        if (parsed && typeof parsed.text === "string") return parsed.text;
      } catch {
        // Plain text that happens to start with a brace.
      }
    }
    return value;
  };
  const scoped = fromValue(scopedText);
  if (scoped.trim()) return scoped;
  if (!profileText) return "";
  try {
    const profile = JSON.parse(profileText);
    return typeof profile?.resumeText === "string" ? profile.resumeText : "";
  } catch {
    return "";
  }
}

export function parseAtsLastCheck(serialized) {
  if (!serialized) return null;
  try {
    const value = JSON.parse(serialized);
    if (!value || typeof value !== "object") return null;
    const score = Number(value.score);
    return {
      score: Number.isFinite(score) ? Math.round(clampScore(score)) : null,
      jobTitle: cleanLabel(value.jobTitle),
      checkedAt: validDate(value.checkedAt),
    };
  } catch {
    return null;
  }
}

export function countLibraryItems(serialized) {
  if (!serialized) return 0;
  try {
    const value = JSON.parse(serialized);
    return Array.isArray(value) ? value.filter((item) => item && typeof item === "object").length : 0;
  } catch {
    return null;
  }
}

/**
 * The one thing to do next, in priority order.
 * @param {{ hasResume: boolean, hasAtsCheck: boolean, interviewCount: number, assessmentCount: number, weakArea: null | { label, score, to } }} state
 */
export function nextBestAction({ hasResume, hasAtsCheck, interviewCount, assessmentCount, weakArea }) {
  if (!hasResume) {
    return {
      id: "resume",
      title: "Upload or build your resume",
      description: "Add it once. ATS checks, job matches, tailoring and interview questions all use the same resume.",
      cta: "Add my resume",
      to: "/resume/dashboard",
      secondary: { label: "Build one from scratch", to: "/resume/builder" },
    };
  }
  if (!hasAtsCheck) {
    return {
      id: "ats",
      title: "Check your resume against a job",
      description: "Your resume is ready. Paste a job description to see which required skills and keywords it is missing.",
      cta: "Open the ATS checker",
      to: "/ats-checker",
      secondary: { label: "Explore roles first", to: "/domains" },
    };
  }
  if (!interviewCount) {
    return {
      id: "interview",
      title: "Practise your first mock interview",
      description: "Answer role-specific questions out loud and get feedback on what to improve.",
      cta: "Start practising",
      to: "/interview",
      secondary: { label: "Take an assessment instead", to: "/assessment" },
    };
  }
  if (weakArea) {
    return {
      id: "weak-area",
      title: `Strengthen ${weakArea.label}`,
      description: `Your latest ${weakArea.label} assessment score was ${weakArea.score}%. Review the skills for this area, then retake the assessment.`,
      cta: "See what to learn",
      to: weakArea.to,
      secondary: { label: "Browse learning resources", to: "/resources" },
    };
  }
  if (!assessmentCount) {
    return {
      id: "assessment",
      title: "Take a skill assessment",
      description: "Find out which topics you are strong in and which need revision.",
      cta: "Start an assessment",
      to: "/assessment",
      secondary: { label: "Browse learning resources", to: "/resources" },
    };
  }
  return {
    id: "apply",
    title: "Prepare for a real job",
    description: "You have the basics in place. Add a job description to get a tailored resume and interview preparation for it.",
    cta: "Prepare for a job",
    to: "/resume/match-tailor",
    secondary: { label: "Search jobs", to: "/resume/job-match" },
  };
}

/** The path from resume to application, with what the user has done so far. */
export function buildJourney({ hasResume, readiness, atsLastCheck, practice, actionId }) {
  const sessions = practice.interviewCount + practice.assessmentCount;
  const current = { resume: "resume", ats: "check", apply: "apply" }[actionId] || "practise";
  return [
    { id: "resume", label: "Resume", to: "/resume/dashboard", done: hasResume, detail: hasResume ? (readiness === null ? "Saved" : `ATS readiness ${readiness}/100`) : "Add it once" },
    {
      id: "check",
      label: "Check",
      to: "/ats-checker",
      done: Boolean(atsLastCheck),
      detail: atsLastCheck ? [atsLastCheck.score !== null && `${atsLastCheck.score}/100`, atsLastCheck.jobTitle].filter(Boolean).join(" for ") || "Done" : "Match it to a job",
    },
    { id: "practise", label: "Practise", to: "/interview", done: sessions > 0, detail: sessions ? `${sessions} session${sessions === 1 ? "" : "s"} done` : "Mock interview" },
    { id: "apply", label: "Apply", to: "/resume/match-tailor", done: false, detail: "Tailored resume and prep" },
  ].map((step) => ({ ...step, current: step.id === current }));
}

/** Plan usage response → display rows. Returns null for an unusable payload. */
export function describeUsage(payload) {
  if (!payload || typeof payload !== "object" || !payload.usage) return null;
  const planNames = { free: "Free", plus: "Plus", pro: "Pro" };
  const row = (label, entry) => {
    const used = Number(entry?.used);
    const limit = Number(entry?.limit);
    if (!Number.isFinite(used) || !Number.isFinite(limit)) return null;
    return { label, used, limit, remaining: Math.max(0, limit - used) };
  };
  return {
    plan: planNames[payload.plan] || "Free",
    expiresAt: validDate(payload.expiresAt),
    rows: [
      row("AI interviews", payload.usage.interviews),
      row("Assessments", payload.usage.assessments),
      row("Research searches", payload.usage.research),
    ].filter(Boolean),
  };
}

export function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
