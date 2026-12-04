/**
 * AI Job Discovery match engine: scores one job listing against a confirmed
 * candidate profile, 0–100, with an itemised, evidence-based explanation.
 *
 * Deterministic and pure (runs in Node and the browser). It never claims a
 * requirement is met without evidence: when a listing or profile says nothing
 * about a criterion, that criterion is reported as "not stated" and counts as
 * neutral (0.5) instead of a guess either way.
 */
import { parseJobDescription } from "../ats/ats-engine.js";
import { SKILL_TAXONOMY } from "../ats/skills-taxonomy.js";
import { compareLocation, detectStatedWorkMode, detectWorkMode } from "./locations.js";
import { DEFAULT_MATCH_WEIGHTS, MATCH_CRITERIA } from "./match-weights.js";
import { normalizeTitle, seniorityLevel, titleSimilarity } from "./titles.js";

const NEUTRAL = 0.5;

const CRITERION_LABELS = {
  title: "Job title relevance",
  skills: "Skills compatibility",
  experience: "Experience compatibility",
  location: "Location & work mode",
  education: "Education & certifications",
  industry: "Industry relevance",
};

/* ── Skills ────────────────────────────────────────────────────────────── */

const SKILL_INDEX = new Map();
for (const [name, , aliases = [], group] of SKILL_TAXONOMY) {
  const entry = { name, group: group || null };
  SKILL_INDEX.set(name.toLowerCase(), entry);
  for (const alias of aliases) SKILL_INDEX.set(alias.replace(/^[=!]/, "").toLowerCase(), entry);
}

/** "powerbi" → "Power BI" when the taxonomy knows the skill; otherwise the trimmed input. */
export function canonicalSkill(name) {
  const text = String(name || "").replace(/\s+/g, " ").trim();
  return SKILL_INDEX.get(text.toLowerCase())?.name || text;
}

function skillGroup(name) {
  return SKILL_INDEX.get(String(name || "").toLowerCase())?.group || null;
}

/* ── Listing helpers ───────────────────────────────────────────────────── */

export const EMPLOYMENT_TYPES = ["full-time", "part-time", "contract", "internship"];
export const WORK_MODES = ["onsite", "hybrid", "remote"];

/** "full_time", "Permanent", "Intern" → "full-time" | "part-time" | "contract" | "internship" | null. */
export function normalizeEmploymentType(...texts) {
  const text = texts.filter(Boolean).join(" ").toLowerCase();
  if (/\bintern(ship)?s?\b|\bapprentice/.test(text)) return "internship";
  if (/\b(contract|contractor|freelance|temporary|temp|fixed[\s-]term)\b/.test(text)) return "contract";
  if (/\bpart[\s_-]?time\b/.test(text)) return "part-time";
  if (/\b(full[\s_-]?time|permanent|fulltime)\b/.test(text)) return "full-time";
  return null;
}

function lpa(value) {
  return `₹${(value / 100000).toFixed(value % 100000 ? 1 : 0)} LPA`;
}

function list(items, max = 3) {
  const shown = items.slice(0, max);
  return items.length > max ? `${shown.join(", ")} and ${items.length - max} more` : shown.join(", ");
}

/* ── Profile helpers ───────────────────────────────────────────────────── */

function uniqueTitles(titles) {
  const seen = new Set();
  return titles.filter((title) => {
    const key = normalizeTitle(title);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Titles to search job boards for, most important first: targets, current, then related. */
export function profileSearchTitles(profile, max = 3) {
  return uniqueTitles([...(profile?.targetTitles || []), profile?.currentTitle || "", ...(profile?.relatedTitles || [])]).slice(0, max);
}

/* ── Criteria ──────────────────────────────────────────────────────────── */

function titleCriterion(profile, job) {
  const candidates = [
    ...(profile.targetTitles || []).map((title) => [title, 1, "target"]),
    ...(profile.currentTitle ? [[profile.currentTitle, 1, "current"]] : []),
    ...(profile.relatedTitles || []).map((title) => [title, 0.85, "related"]),
    ...(profile.previousTitles || []).map((title) => [title, 0.75, "previous"]),
  ];
  if (!candidates.length) return { value: null, detail: "Add a current or target designation to compare titles." };
  let best = { score: 0 };
  for (const [title, factor, kind] of candidates) {
    const score = titleSimilarity(job.title, title) * factor;
    if (score > best.score) best = { score, title, kind };
  }
  const value = Math.round(best.score * 100) / 100;
  if (value >= 0.9) return { value, detail: `Matches your ${best.kind} designation “${best.title}”.` };
  if (value >= 0.5) return { value, detail: `Related to your ${best.kind} designation “${best.title}”.` };
  return { value, detail: "The title is outside your current, previous and target designations." };
}

/** Primary skills, secondary skills and tools together. */
export function profileSkills(profile) {
  return [...(profile?.skills || []), ...(profile?.secondarySkills || []), ...(profile?.tools || [])];
}

function skillsCriterion(profile, parsed) {
  const hard = parsed.hardSkills;
  const empty = { matched: [], related: [], missing: [], requiredMissing: [] };
  if (!hard.length) return { value: null, detail: "The listing doesn't name specific skills.", ...empty };
  const all = profileSkills(profile);
  const have = new Set(all.map((skill) => canonicalSkill(skill).toLowerCase()));
  if (!have.size) return { value: null, detail: "Add your skills to compare them with this listing.", ...empty };
  const groups = new Map();
  for (const skill of all) {
    const group = skillGroup(canonicalSkill(skill));
    if (group && !groups.has(group)) groups.set(group, canonicalSkill(skill));
  }
  const matched = [];
  const related = [];
  const missing = [];
  const requiredMissing = [];
  let earned = 0;
  let total = 0;
  for (const skill of hard) {
    total += skill.weight;
    if (have.has(skill.term.toLowerCase())) {
      matched.push(skill.term);
      earned += skill.weight;
    } else if (skill.group && groups.has(skill.group)) {
      related.push({ term: skill.term, via: groups.get(skill.group) });
      earned += skill.weight * 0.4;
    } else {
      missing.push(skill.term);
      if (skill.tier === "required") requiredMissing.push(skill.term);
    }
  }
  const value = total ? Math.round((earned / total) * 100) / 100 : null;
  const relatedNote = related.length ? `, plus ${related.length} related` : "";
  return { value, detail: `You have ${matched.length} of the ${hard.length} skills this listing names${relatedNote}.`, matched, related, missing, requiredMissing };
}

function experienceCriterion(profile, job, parsed) {
  const years = Number.isFinite(profile.experienceYears) ? profile.experienceYears : null;
  const seniority = seniorityLevel(job.title);
  if (years === null) return { value: null, detail: "Add your total experience to compare it." };
  const yearsText = `${years} year${years === 1 ? "" : "s"}`;
  const min = parsed.minYears;
  if (min === null || min === undefined) {
    if (seniority >= 3 && years < 3) return { value: 0.4, detail: `Senior-level title; your profile shows ${yearsText}.` };
    if (seniority >= 4 && years < 6) return { value: 0.5, detail: `Leadership title; your profile shows ${yearsText}.` };
    return { value: null, detail: "The listing doesn't state an experience requirement." };
  }
  if (min === 0) return years <= 2 ? { value: 1, detail: "Open to freshers / entry level." } : { value: 0.8, detail: `Entry-level role; you have ${yearsText}.` };
  if (years >= min) return { value: 1, detail: `Asks for ${min}+ years; you have ${yearsText}.` };
  if (years >= min - 0.5) return { value: 0.8, detail: `Asks for ${min}+ years; you have ${yearsText} (close).` };
  return { value: Math.round(Math.max(0, Math.min(1, years / min)) * 0.7 * 100) / 100, detail: `Asks for ${min}+ years; you have ${yearsText}.` };
}

function locationCriterion(profile, job) {
  const prefs = profile.preferences || {};
  const result = compareLocation(job, prefs.locations);
  const modes = (prefs.workModes || []).filter((mode) => WORK_MODES.includes(mode));
  if (job.workMode && modes.length && !modes.includes(job.workMode)) {
    return { value: Math.min(result.value ?? NEUTRAL, 0.3), detail: `${result.detail} It is ${job.workMode}, which isn't in your work-mode preferences.`, modeMismatch: true };
  }
  return { value: result.value, detail: result.detail };
}

function educationCriterion(profile, parsed) {
  const req = parsed.education || {};
  const certs = parsed.certifications || [];
  if (!req.level && !certs.length) return { value: null, detail: "The listing doesn't state an education requirement." };
  const parts = [];
  const details = [];
  if (req.level) {
    const have = Number(profile.degreeLevel) || 0;
    if (!have) {
      details.push(`Asks for a ${req.levelLabel} degree; none found on your profile.`);
      parts.push([0.3, 0.7]);
    } else if (have >= req.level) {
      details.push(`Asks for a ${req.levelLabel} degree; you have ${profile.degreeLabel || "one"}.`);
      parts.push([1, 0.7]);
    } else {
      details.push(`Asks for a ${req.levelLabel} degree${req.preferredOnly ? " (preferred)" : ""}; you have ${profile.degreeLabel || "a lower degree"}.`);
      parts.push([req.preferredOnly ? 0.6 : 0.1, 0.7]);
    }
  }
  if (certs.length) {
    const have = (profile.certifications || []).map((cert) => cert.toLowerCase());
    const hits = certs.filter((cert) => have.some((item) => item.includes(cert.toLowerCase()) || cert.toLowerCase().includes(item)));
    details.push(`Certifications: ${hits.length} of ${certs.length} listed.`);
    parts.push([hits.length / certs.length, 0.3]);
  }
  const weight = parts.reduce((sum, [, w]) => sum + w, 0);
  return { value: Math.round((parts.reduce((sum, [v, w]) => sum + v * w, 0) / weight) * 100) / 100, detail: details.join(" ") };
}

function industryCriterion(profile, job) {
  const industries = [...new Set([...(profile.industries || []), ...(profile.preferences?.industries || [])].map((item) => String(item).trim()).filter(Boolean))];
  if (!industries.length) return { value: null, detail: "No industries on your profile." };
  const text = ` ${[job.title, job.company, job.category, ...(job.tags || []), job.description].filter(Boolean).join(" ").toLowerCase()} `;
  const hit = industries.find((industry) => text.includes(industry.toLowerCase()));
  if (hit) return { value: 1, detail: `Mentions ${hit}, an industry on your profile.` };
  return { value: null, detail: "The listing doesn't mention your industries." };
}

/* ── Score ─────────────────────────────────────────────────────────────── */

export function matchBand(score) {
  if (score >= 80) return { band: "strong", label: "Strong match" };
  if (score >= 65) return { band: "good", label: "Good match" };
  if (score >= 45) return { band: "partial", label: "Partial match" };
  return { band: "weak", label: "Weak match" };
}

/**
 * @param {object} profile  confirmed job profile (see backend profile-api)
 * @param {object} job      normalised listing
 * @param {{ weights?: object }} [options]
 */
export function scoreJob(profile, job, { weights = DEFAULT_MATCH_WEIGHTS } = {}) {
  const safeProfile = profile || {};
  const listing = { ...job, workMode: job.workMode || detectWorkMode(job.title, job.location) || detectStatedWorkMode(job.description) };
  const parsed = parseJobDescription(`${listing.title || ""}\n${listing.description || ""}`, { jobTitle: listing.title || "" });

  const skills = skillsCriterion(safeProfile, parsed);
  const location = locationCriterion(safeProfile, listing);
  const results = {
    title: titleCriterion(safeProfile, listing),
    skills,
    experience: experienceCriterion(safeProfile, listing, parsed),
    location,
    education: educationCriterion(safeProfile, parsed),
    industry: industryCriterion(safeProfile, listing),
  };

  let total = 0;
  let earned = 0;
  let known = 0;
  const criteria = MATCH_CRITERIA.map((id) => {
    const weight = Number(weights[id]) || 0;
    const { value, detail } = results[id];
    total += weight;
    earned += weight * (value ?? NEUTRAL);
    if (value !== null && value !== undefined) known += weight;
    return { id, label: CRITERION_LABELS[id], weight, value: value ?? null, status: value === null || value === undefined ? "unknown" : value >= 0.75 ? "strong" : value >= 0.45 ? "partial" : "weak", detail };
  });
  const score = total ? Math.round((earned / total) * 100) : 0;
  const knownShare = total ? known / total : 0;
  const confidence = knownShare >= 0.7 ? "high" : knownShare >= 0.45 ? "medium" : "low";

  const reasons = criteria.filter((item) => item.status === "strong").map((item) => item.detail);
  const concerns = criteria.filter((item) => item.status === "weak").map((item) => item.detail);
  if (skills.requiredMissing.length) concerns.push(`Required skills not on your profile: ${list(skills.requiredMissing, 4)}.`);

  const prefs = safeProfile.preferences || {};
  const employmentType = listing.employmentType || null;
  if (employmentType && prefs.employmentTypes?.length && !prefs.employmentTypes.includes(employmentType)) {
    concerns.push(`This is a ${employmentType} role, which isn't in your employment-type preferences.`);
  }
  if (prefs.salaryMin && listing.salaryMax && listing.salaryMax < prefs.salaryMin) {
    concerns.push(`Listed pay (up to ${lpa(listing.salaryMax)}${listing.salaryPredicted ? ", estimated" : ""}) is below your minimum of ${lpa(prefs.salaryMin)}.`);
  }
  if (confidence === "low") concerns.push("The listing has little detail, so this score is a rough estimate — read the full listing.");

  const { band, label } = matchBand(score);
  const summary = reasons.length
    ? `${label}: ${reasons.slice(0, 2).map((reason) => reason.replace(/\.$/, "").replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase())).join("; ")}.`
    : `${label}: few of your profile details line up with this listing.`;

  return {
    score,
    band,
    label,
    confidence,
    criteria,
    matchedSkills: skills.matched,
    relatedSkills: skills.related,
    missingSkills: skills.missing,
    requiredMissingSkills: skills.requiredMissing,
    experience: { required: parsed.minYears ?? null, fresherFriendly: Boolean(parsed.fresherFriendly), candidate: Number.isFinite(safeProfile.experienceYears) ? safeProfile.experienceYears : null },
    workMode: listing.workMode,
    reasons,
    concerns,
    summary,
  };
}
