/**
 * What a saved resume says about the candidate: closest roles, study path and name.
 * Runs in the browser with the ATS engine and the Career Explorer catalogue. No AI, no network.
 */
import { analyzeAts } from "../../../../../shared/ats/ats-engine.js";
import { academicPaths } from "../../../data/academic-paths.js";
import { ROLES } from "../../explorer/career-data.js";

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const mentions = (text, term) => new RegExp(`(?<![a-z0-9+#])${escapeRegExp(term.toLowerCase())}(?![a-z0-9+#])`).test(text);

// A skill shared by many roles (Excel, Communication) says less than one that only a few ask for.
const ROLES_PER_SKILL = ROLES.reduce((counts, role) => {
  for (const skill of role.coreSkills) counts.set(skill, (counts.get(skill) || 0) + 1);
  return counts;
}, new Map());

/** Catalogue roles closest to the resume, best first: [{ role, matched, missing }]. Needs 2+ core skills in common. */
export function rankRoles(resumeText, limit = 3) {
  const original = String(resumeText || "");
  if (original.trim().length < 80) return [];
  const text = original.toLowerCase();
  let known = new Set();
  try {
    known = new Set(analyzeAts({ resumeText: original }).resume.skills.map((skill) => skill.term.toLowerCase()));
  } catch {
    // Plain keyword matching below still works.
  }
  return ROLES.map((role) => {
    const matched = role.coreSkills.filter((skill) => known.has(skill.toLowerCase()) || mentions(text, skill));
    const missing = role.coreSkills.filter((skill) => !matched.includes(skill));
    const named = mentions(text, role.title) ? 1 : 0;
    const weight = matched.reduce((sum, skill) => sum + 1 / ROLES_PER_SKILL.get(skill), 0);
    return { role, matched, missing, score: weight + matched.length / role.coreSkills.length + named };
  })
    .filter((item) => item.matched.length >= 2)
    .sort((first, second) => second.score - first.score)
    .slice(0, limit)
    .map(({ role, matched, missing }) => ({ role, matched, missing }));
}

/** "B.Tech / B.E. Civil" → patterns for B.Tech, BTech, B.E. and BE. Case-sensitive, so "be" and "ma" stay words. */
function degreePatterns(course) {
  return course.split("/").map((part) => part.trim().split(/\s+/)[0]).filter((degree) => /^[A-Z][A-Za-z.]*$/.test(degree) && (degree.includes(".") || degree === degree.toUpperCase()))
    .map((degree) => new RegExp(`(?<![A-Za-z])${degree.replace(/\.$/, "").split(".").map(escapeRegExp).join("\\.?\\s?")}(?![A-Za-z])`));
}

/** The catalogue course for `branch` whose degree appears first in the resume, or "". */
export function detectCourse(branch, resumeText) {
  let best = { course: "", index: Infinity };
  for (const course of academicPaths[branch]?.courses || []) {
    for (const pattern of degreePatterns(course)) {
      const index = String(resumeText || "").search(pattern);
      if (index >= 0 && index < best.index) best = { course, index };
    }
  }
  return best.course;
}

/** Full practice set-up for a role: { branch, course, domain }. */
export function studyPathForRole(role, resumeText = "") {
  const { branch, domain } = role.interview;
  return { branch, domain, course: detectCourse(branch, resumeText) || academicPaths[branch]?.courses[0] || "" };
}

const NOT_A_NAME = /resume|curriculum|vitae|profile|summary|experience|education|skills|objective|contact|projects/i;

export function findResumeName(text) {
  const lines = String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 12);
  const labelled = lines.find((line) => /^(?:name|candidate)\s*[:-]/i.test(line))?.replace(/^(?:name|candidate)\s*[:-]\s*/i, "");
  if (labelled && labelled.split(/\s+/).length >= 2) return labelled;
  return lines.find((line) => line.length >= 4 && line.length <= 60 && /^[A-Za-z][A-Za-z.' -]+$/.test(line) && line.split(/\s+/).length >= 2 && !NOT_A_NAME.test(line)) || "";
}
