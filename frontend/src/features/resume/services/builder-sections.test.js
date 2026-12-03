import assert from "node:assert/strict";
import test from "node:test";
import { validateResumeText } from "../../../../../shared/resume-validation.js";
import {
  buildResumeModel,
  composeResumeText,
  formatCgpa,
  isValidCgpa,
  normalizeSectionOrder,
  sectionHints,
} from "./builder-sections.js";

test("legacy capitalised section lists become ids, custom sections are kept", () => {
  assert.deepEqual(normalizeSectionOrder(["Summary", "Experience", "custom:Hobbies", "Summary", "Unknown"]), ["summary", "experience", "custom:Hobbies"]);
  assert.ok(normalizeSectionOrder(undefined).includes("internships"));
});

test("model and plain text include entries, CGPA, renamed labels and contact details", () => {
  const profile = {
    name: "Asha Verma",
    headline: "Aspiring Data Analyst",
    email: "asha@example.com",
    phone: "+91 98765 43210",
    education: "B.Sc Statistics, Delhi University, 2021 – 2024",
    cgpa: "8.6",
    skills: "Python, SQL, Excel, Power BI, Tableau, Statistics",
    internshipEntries: [{ id: "1", role: "Data Analyst Intern", company: "Acme", startDate: "Jun 2024", endDate: "Aug 2024", description: "Built 3 dashboards\n- Cleaned 10,000 rows" }],
  };
  const model = buildResumeModel(profile, ["summary", "education", "skills", "internships"], { skills: "Technical Skills" });
  assert.deepEqual(model.sections.map(({ id }) => id), ["education", "skills", "internships"]);
  assert.equal(model.sections[1].label, "Technical Skills");
  assert.match(model.sections[0].content, /CGPA: 8\.6\/10/);
  assert.equal(model.sections[2].content, "**Data Analyst Intern**, Acme\tJun 2024 – Aug 2024\n- Built 3 dashboards\n- Cleaned 10,000 rows");
  const text = composeResumeText(model);
  assert.match(text, /^Asha Verma\nAspiring Data Analyst\nPhone: \+91 98765 43210 \| Email: asha@example.com/);
  assert.match(text, /Internships\nData Analyst Intern, Acme \| Jun 2024 – Aug 2024/);
  assert.equal(validateResumeText(text).valid, true);
});

test("a name plus one skill is not a valid resume (the builder must not save it)", () => {
  const text = composeResumeText(buildResumeModel({ name: "Test", skills: "Python" }));
  assert.equal(validateResumeText(text).valid, false);
});

test("CGPA field accepts 10-point CGPA or a percentage", () => {
  assert.equal(formatCgpa("8.4"), "CGPA: 8.4/10");
  assert.equal(formatCgpa("8.4/10"), "CGPA: 8.4/10");
  assert.equal(formatCgpa("82%"), "Percentage: 82%");
  assert.equal(isValidCgpa("abc"), false);
  assert.equal(isValidCgpa(""), true);
});

test("section hints point out missing CGPA, dates and thin skills", () => {
  assert.equal(sectionHints("skills", "").status, "empty");
  assert.match(sectionHints("education", "B.Tech CSE, VIT, 2025").tips.join(" "), /CGPA/);
  assert.equal(sectionHints("education", "B.Tech CSE, VIT, 2025", { cgpa: "8.1" }).status, "ok");
  assert.match(sectionHints("internships", "Intern at Acme").tips.join(" "), /dates/);
  assert.match(sectionHints("skills", "Python, SQL").tips.join(" "), /at least 6/);
  assert.equal(sectionHints("skills", "Languages: Python, Java, SQL\nTools: Git, Docker, Figma").status, "ok");
});
