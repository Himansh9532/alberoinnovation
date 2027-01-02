import test from "node:test";
import assert from "node:assert/strict";
import { analyzeAts } from "../../../../../shared/ats/ats-engine.js";
import { buildInterviewPrep } from "./interview-prep.js";

const RESUME = "Asha Verma\nasha@example.com\nSkills\nSQL, Excel\nProjects\nSales report - Used SQL to clean 50,000 rows and cut reporting time by 30%.";
const JOB = "Job title: Data Analyst\nRequirements:\nRequired skills: SQL, Tableau, Python. You will build dashboards and work with stakeholders every week.";

test("prep separates skills you can prove from gaps to revise", () => {
  const prep = buildInterviewPrep(analyzeAts({ resumeText: RESUME, jobDescription: JOB, jobTitle: "Data Analyst" }), "Acme");
  assert.ok(prep.strengths.some((item) => item.term === "SQL"));
  assert.ok(prep.gaps.some((item) => item.term === "Tableau"));
  assert.ok(prep.gaps.every((item) => !prep.strengths.some((strength) => strength.term === item.term)));
  assert.match(prep.opening[0], /Data Analyst at Acme/);
});

test("prep needs a job description", () => {
  assert.equal(buildInterviewPrep(null), null);
  assert.equal(buildInterviewPrep(analyzeAts({ resumeText: RESUME })), null);
});
