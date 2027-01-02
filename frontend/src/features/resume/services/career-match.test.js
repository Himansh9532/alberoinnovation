import test from "node:test";
import assert from "node:assert/strict";
import { detectCourse, findResumeName, rankRoles, studyPathForRole } from "./career-match.js";

const ANALYST = `Asha Verma
asha@example.com | +91 98765 43210
Education
BCA Data Analytics, Pune University, 2022 - 2025
Skills
SQL, Excel, Power BI, Python, Statistics, Data Visualization
Projects
Sales dashboard - Built a Power BI dashboard on 50,000 rows.`;

test("rankRoles puts the closest role first and explains the match", () => {
  const [best] = rankRoles(ANALYST);
  assert.equal(best.role.title, "Data Analyst");
  assert.ok(best.matched.includes("SQL"));
  assert.ok(best.missing.every((skill) => !best.matched.includes(skill)));
});

test("rankRoles stays quiet without enough evidence", () => {
  assert.deepEqual(rankRoles(""), []);
  assert.deepEqual(rankRoles("I enjoy travelling, cooking and meeting people from many different places around the whole world."), []);
});

test("studyPathForRole reads the degree from the resume", () => {
  const [best] = rankRoles(ANALYST);
  assert.deepEqual(studyPathForRole(best.role, ANALYST), { branch: "Data Analytics", domain: "Business Intelligence", course: "BCA Data Analytics" });
});

test("detectCourse accepts dotted and undotted degrees but not ordinary words", () => {
  assert.equal(detectCourse("Civil", "BTech in Civil Engineering, 2024"), "B.Tech / B.E. Civil Engineering");
  assert.equal(detectCourse("Civil", "B.E Civil, 2024"), "B.Tech / B.E. Civil Engineering");
  assert.equal(detectCourse("Civil", "I will be there"), "");
  assert.equal(detectCourse("Unknown", "B.Tech"), "");
});

test("findResumeName skips headings", () => {
  assert.equal(findResumeName(ANALYST), "Asha Verma");
  assert.equal(findResumeName("Curriculum Vitae\nRavi Kumar"), "Ravi Kumar");
  assert.equal(findResumeName("Name: Meera Iyer"), "Meera Iyer");
  assert.equal(findResumeName(""), "");
});
