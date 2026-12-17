import test from "node:test";
import assert from "node:assert/strict";
import { FIELDS, ROLES, getRole, getRoleSkills, getRolesForField } from "../career-data.js";
import { RESOURCES, RESOURCE_TYPES } from "../resources-data.js";
import { ACADEMY_COURSES, ACADEMY_PROGRAMS } from "../academy-data.js";
import { academicPaths } from "../../../data/academic-paths.js";
import { buildRoadmap, buildRoleJobDescription, filterResources, matchRoleSkills, recommendResources, roleActionLinks } from "./explorer-match.js";

test("every field has 4-6 roles and every role is well-formed", () => {
  const ids = new Set();
  for (const field of FIELDS) {
    const roles = getRolesForField(field.id);
    assert.ok(roles.length >= 4 && roles.length <= 6, `${field.id} has ${roles.length} roles`);
  }
  for (const role of ROLES) {
    assert.ok(!ids.has(role.id), `duplicate role id ${role.id}`);
    ids.add(role.id);
    assert.ok(FIELDS.some((field) => field.id === role.field), `${role.id} has unknown field`);
    assert.ok(role.coreSkills.length >= 4, `${role.id} needs core skills`);
    assert.ok(role.projects.length >= 2, `${role.id} needs projects`);
    assert.ok(Array.isArray(role.credentials));
    const path = academicPaths[role.interview.branch];
    assert.ok(path, `${role.id}: unknown interview branch ${role.interview.branch}`);
    assert.ok(path.domains.includes(role.interview.domain), `${role.id}: domain ${role.interview.domain} not in ${role.interview.branch}`);
  }
});

test("resources use official https URLs, known types and fields", () => {
  const typeIds = new Set(RESOURCE_TYPES.map((type) => type.id));
  const fieldIds = new Set([...FIELDS.map((field) => field.id), "all"]);
  const seen = new Set();
  for (const resource of RESOURCES) {
    assert.ok(!seen.has(resource.id));
    seen.add(resource.id);
    assert.match(resource.url, /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//);
    assert.ok(typeIds.has(resource.type), `${resource.id} type`);
    for (const field of resource.fields) assert.ok(fieldIds.has(field), `${resource.id} field ${field}`);
  }
});

test("Albero Academy courses link to the academy, show a fee and filter like resources", () => {
  const ids = new Set([...RESOURCES, ...ACADEMY_COURSES].map((course) => course.id));
  assert.equal(ids.size, RESOURCES.length + ACADEMY_COURSES.length);
  const fieldIds = new Set([...FIELDS.map((field) => field.id), "all"]);
  for (const course of ACADEMY_COURSES) {
    assert.match(course.url, /^https:\/\/www\.alberoacademy\.com\/(programs|resources\/(tracks|tutorials))\/[a-z-]+$/);
    assert.ok(course.fields.every((field) => fieldIds.has(field)), course.id);
    assert.match(course.cost, course.kind === "program" ? /^₹[\d,]+ self-paced, ₹[\d,]+ mentor-led$/ : /^Free$/);
  }
  assert.equal(filterResources(ACADEMY_PROGRAMS, { type: "course" }).length, 8);
  assert.equal(filterResources(ACADEMY_COURSES, { type: "practice" }).length, 0);
  assert.deepEqual(filterResources(ACADEMY_PROGRAMS, { query: "kubernetes" }).map((course) => course.id), ["academy-devops-cloud"]);
  // Paid programs must not reach the "Free resources for these skills" list.
  assert.ok(!RESOURCES.some((resource) => resource.provider === "Albero Academy"));
});

test("synthetic JD lists the role skills", () => {
  const jd = buildRoleJobDescription(getRole("data-analyst"));
  assert.match(jd, /Job title: Data Analyst/);
  assert.match(jd, /Required skills: Excel, SQL/);
});

test("matchRoleSkills returns null without a resume", () => {
  assert.equal(matchRoleSkills(getRole("data-analyst"), ""), null);
  assert.equal(matchRoleSkills(getRole("data-analyst"), "   "), null);
});

test("matchRoleSkills finds skills present in the resume and marks the rest missing", () => {
  const resume = `Priya Sharma
priya@example.com | +91 98765 43210
Summary
Final-year B.Com student aiming for a Data Analyst role.
Skills
Excel, SQL, Power BI
Projects
Sales dashboard (2024): built a Power BI dashboard and wrote SQL queries to analyse 50,000 orders.`;
  const match = matchRoleSkills(getRole("data-analyst"), resume);
  const status = Object.fromEntries(match.skills.map((skill) => [skill.name, skill.status]));
  assert.equal(status.Excel, "matched");
  assert.equal(status.SQL, "matched");
  assert.equal(status["Power BI"], "matched");
  assert.equal(status.Python, "missing");
  assert.equal(match.coreTotal, getRole("data-analyst").coreSkills.length);
  assert.ok(match.coverage > 0 && match.coverage < 100);
  assert.equal(match.titleInResume, true);
});

test("custom (non-taxonomy) role skills are matched too", () => {
  const role = getRole("school-teacher");
  const match = matchRoleSkills(role, "Skills\nLesson Planning, Classroom Management, Teaching\nEducation\nB.Ed. 2024");
  const status = Object.fromEntries(match.skills.map((skill) => [skill.name, skill.status]));
  assert.equal(status["Lesson Planning"], "matched");
  assert.equal(status["Classroom Management"], "matched");
});

test("a resume that lists every skill of a role matches every skill", () => {
  for (const id of ["software-developer", "ui-ux-designer", "accounts-executive", "gis-analyst"]) {
    const role = getRole(id);
    const resume = `Skills\n${getRoleSkills(role).join(", ")}\nProjects\nBuilt things using ${getRoleSkills(role).join(", ")}.`;
    const match = matchRoleSkills(role, resume);
    const missing = match.skills.filter((skill) => skill.status !== "matched").map((skill) => skill.name);
    assert.deepEqual(missing, [], `${id} missing ${missing.join(", ")}`);
    assert.equal(match.coverage, 100);
  }
});

test("roadmap has three stages and targets missing skills", () => {
  const role = getRole("data-analyst");
  const noResume = buildRoadmap(role);
  assert.deepEqual(noResume.map((stage) => stage.id), ["foundation", "projects", "job-ready"]);
  assert.equal(noResume[0].items.filter((item) => item.skill).length, role.coreSkills.length);

  const match = { skills: role.coreSkills.map((name) => ({ name, core: true, status: name === "Python" ? "missing" : "matched" })), titleInResume: false };
  const withResume = buildRoadmap(role, match);
  assert.deepEqual(withResume[0].items.filter((item) => item.skill).map((item) => item.skill), ["Python"]);
  assert.ok(withResume[2].items.some((item) => item.text.includes(`"${role.title}"`)));
});

test("recommendResources prefers resources for missing skills", () => {
  const role = getRole("software-developer");
  const recommended = recommendResources(role, RESOURCES);
  assert.ok(recommended.length > 0 && recommended.length <= 6);
  assert.ok(recommended.every((resource) => resource.covers.length > 0));
  const designRole = getRole("ui-ux-designer");
  assert.ok(recommendResources(designRole, RESOURCES).some((resource) => resource.id === "coursera" || resource.id === "material-design"));
});

test("filterResources filters by field, type and query", () => {
  assert.equal(filterResources(RESOURCES).length, RESOURCES.length);
  const law = filterResources(RESOURCES, { field: "law" });
  assert.ok(law.some((resource) => resource.id === "indian-kanoon"));
  assert.ok(law.some((resource) => resource.fields.includes("all")));
  assert.ok(!law.some((resource) => resource.id === "leetcode"));
  assert.ok(filterResources(RESOURCES, { type: "aptitude" }).every((resource) => resource.type === "aptitude"));
  assert.deepEqual(filterResources(RESOURCES, { query: "kanoon" }).map((resource) => resource.id), ["indian-kanoon"]);
  assert.ok(filterResources(RESOURCES, { query: "power bi" }).some((resource) => resource.id === "microsoft-learn"));
});

test("role action links carry the role to the other tools", () => {
  const links = roleActionLinks(getRole("data-analyst"));
  assert.equal(links.ats, "/ats-checker?role=Data+Analyst");
  assert.equal(links.jobs, "/resume/job-match?q=Data+Analyst");
  assert.match(links.interview, /^\/interview\/start\?branch=Data\+Analytics&domain=Business\+Intelligence/);
  assert.match(links.assessment, /^\/assessment\/start\?/);
});
