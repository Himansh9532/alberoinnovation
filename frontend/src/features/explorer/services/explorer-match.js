/**
 * Career Explorer logic: compare a stored resume with a role, build the
 * Foundation → Projects → Job-ready roadmap, recommend and filter resources.
 * Pure functions (no DOM, no storage) so they run under node:test.
 */

import { analyzeAts } from "../../../../../shared/ats/ats-engine.js";
import { SKILL_TAXONOMY } from "../../../../../shared/ats/skills-taxonomy.js";
import { getRoleSkills } from "../career-data.js";

const TAXONOMY_NAMES = new Map(SKILL_TAXONOMY.map(([name]) => [name.toLowerCase(), name]));

/** Role skills that the ATS taxonomy does not know, passed to the engine as custom skills. */
export function customSkillsFor(role) {
  return getRoleSkills(role).filter((skill) => !TAXONOMY_NAMES.has(skill.toLowerCase()));
}

/** A synthetic job description built only from the role data (never shown as a real job). */
export function buildRoleJobDescription(role) {
  const lines = [
    `Job title: ${role.title}`,
    "",
    "About the role:",
    role.summary,
    "",
    "Requirements:",
    `Required skills: ${role.coreSkills.join(", ")}.`,
  ];
  if (role.extraSkills?.length) lines.push("", `Good to have: ${role.extraSkills.join(", ")}.`);
  lines.push("", "Freshers and recent graduates are welcome to apply.");
  return lines.join("\n");
}

/**
 * Compare a resume with a role's skills.
 * Returns null when there is no resume text.
 *   skills: [{ name, core, status: "matched" | "related" | "missing", relatedTo? }]
 */
export function matchRoleSkills(role, resumeText) {
  const text = typeof resumeText === "string" ? resumeText.trim() : "";
  if (!role || !text) return null;
  const extraSkills = customSkillsFor(role);
  const result = analyzeAts({ resumeText: text, jobDescription: buildRoleJobDescription(role), jobTitle: role.title, extraSkills });
  const byTerm = new Map();
  for (const item of [...(result.keywords?.hard || []), ...(result.keywords?.soft || [])]) byTerm.set(item.term.toLowerCase(), item);
  const resumeTerms = new Set((result.resume?.skills || []).map((item) => item.term.toLowerCase()));
  const core = new Set(role.coreSkills);

  const skills = getRoleSkills(role).map((name) => {
    const key = (TAXONOMY_NAMES.get(name.toLowerCase()) || name).toLowerCase();
    const found = byTerm.get(key);
    if (found?.status === "matched" || resumeTerms.has(key)) return { name, core: core.has(name), status: "matched" };
    if (found?.status === "related") return { name, core: core.has(name), status: "related", relatedTo: found.relatedTo || [] };
    return { name, core: core.has(name), status: "missing" };
  });
  const coreSkills = skills.filter((skill) => skill.core);
  const coreMatched = coreSkills.filter((skill) => skill.status === "matched").length;
  return {
    skills,
    coreMatched,
    coreTotal: coreSkills.length,
    coverage: coreSkills.length ? Math.round((coreMatched / coreSkills.length) * 100) : 0,
    titleInResume: result.job?.titleStatus === "exact" || result.job?.titleStatus === "core",
  };
}

/** Three-stage roadmap generated from the role data and (optionally) the resume match. */
export function buildRoadmap(role, match = null) {
  const statusOf = (name) => match?.skills.find((skill) => skill.name === name)?.status || null;
  const missingCore = role.coreSkills.filter((name) => statusOf(name) !== "matched");
  const missingExtra = (role.extraSkills || []).filter((name) => statusOf(name) !== "matched");

  const foundation = [];
  if (!match) {
    foundation.push(...role.coreSkills.map((name) => ({ text: `Learn ${name}`, skill: name })));
  } else if (missingCore.length) {
    foundation.push(...missingCore.map((name) => ({ text: `Learn ${name}${statusOf(name) === "related" ? " (you list a related skill — learn the exact one)" : ""}`, skill: name })));
  } else {
    foundation.push({ text: "Your resume already lists every core skill — revise them so you can explain each one in an interview." });
  }
  if (missingExtra.length) foundation.push({ text: `Then add good-to-have skills: ${missingExtra.slice(0, 4).join(", ")}` });

  const projects = role.projects.map((text) => ({ text }));
  const proveSkills = (match ? missingCore : role.coreSkills).slice(0, 4);
  if (proveSkills.length) projects.push({ text: `Make sure your projects show ${proveSkills.join(", ")} in use, not just listed under Skills.` });
  projects.push({ text: "Put each project on GitHub, Behance or a portfolio page and link it from your resume." });

  const jobReady = [
    { text: match?.titleInResume ? `Your resume already names "${role.title}" — keep it in your headline.` : `Add the target title "${role.title}" to your resume headline or summary.` },
    { text: "Run the ATS checker against a real job description before each application." },
    { text: "Practise a mock interview for this role and review the feedback." },
  ];
  if (role.credentials?.length) jobReady.push({ text: `Consider: ${role.credentials.map((item) => item.name).join("; ")}` });
  jobReady.push({ text: "Apply through your college placement cell, job portals and company career pages." });

  return [
    { id: "foundation", label: "Stage 1", title: "Foundation", description: "Build the skills employers screen for.", items: foundation },
    { id: "projects", label: "Stage 2", title: "Projects", description: "Prove the skills with work you can show.", items: projects },
    { id: "job-ready", label: "Stage 3", title: "Job-ready", description: "Present yourself and start applying.", items: jobReady },
  ];
}

/** Resources that teach the role's skills, missing skills first. */
export function recommendResources(role, resources, match = null, limit = 6) {
  const allSkills = getRoleSkills(role).map((skill) => skill.toLowerCase());
  const missing = new Set((match ? match.skills.filter((skill) => skill.status !== "matched").map((skill) => skill.name) : role.coreSkills).map((skill) => skill.toLowerCase()));
  return resources
    .map((resource) => {
      const skills = (resource.skills || []).map((skill) => skill.toLowerCase());
      const forMissing = skills.filter((skill) => missing.has(skill));
      const forRole = skills.filter((skill) => allSkills.includes(skill));
      const fieldFit = resource.fields.includes(role.field) ? 1 : 0;
      const score = forMissing.length * 3 + forRole.length + fieldFit;
      const covers = (resource.skills || []).filter((skill) => missing.has(skill.toLowerCase()) || allSkills.includes(skill.toLowerCase()));
      return { resource, score, covers, relevant: forRole.length > 0 };
    })
    .filter((item) => item.relevant)
    .sort((a, b) => b.score - a.score || a.resource.name.localeCompare(b.resource.name))
    .slice(0, limit)
    .map(({ resource, covers }) => ({ ...resource, covers: covers.slice(0, 4) }));
}

/** Filter the resource list by field id, type id and free-text query. */
export function filterResources(resources, { field = "all", type = "all", query = "" } = {}) {
  const needle = String(query || "").trim().toLowerCase();
  return resources.filter((resource) => {
    if (field && field !== "all" && !resource.fields.includes("all") && !resource.fields.includes(field)) return false;
    if (type && type !== "all" && resource.type !== type) return false;
    if (!needle) return true;
    const haystack = [resource.name, resource.provider, resource.description, ...(resource.skills || [])].join(" ").toLowerCase();
    return needle.split(/\s+/).every((word) => haystack.includes(word));
  });
}

/** Links that hand the role over to the other tools. */
export function roleActionLinks(role) {
  const interviewQuery = new URLSearchParams({ branch: role.interview.branch, domain: role.interview.domain, role: role.title }).toString();
  return {
    interview: `/interview/start?${interviewQuery}`,
    assessment: `/assessment/start?${new URLSearchParams({ branch: role.interview.branch, domain: role.interview.domain }).toString()}`,
    jobs: `/resume/job-match?${new URLSearchParams({ q: role.title }).toString()}`,
    ats: `/ats-checker?${new URLSearchParams({ role: role.title }).toString()}`,
  };
}
