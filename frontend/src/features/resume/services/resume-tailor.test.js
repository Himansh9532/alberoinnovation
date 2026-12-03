import assert from "node:assert/strict";
import test from "node:test";
import { addConfirmedSkills } from "./resume-tailor.js";
import { friendlyApiError } from "./ai-client.js";

const resume = `Asha Verma
asha@example.com

SKILLS
Python, SQL

PROJECTS
Sales dashboard`;

test("nothing is added unless the user confirms a skill", () => {
  assert.deepEqual(addConfirmedSkills(resume, []), { text: resume, added: [] });
});

test("confirmed skills go at the end of the Skills section, skipping ones already present", () => {
  const result = addConfirmedSkills(resume, ["Tableau", "python", "Excel"]);
  assert.deepEqual(result.added, ["Tableau", "Excel"]);
  assert.equal(result.text, `Asha Verma
asha@example.com

SKILLS
Python, SQL
Additional: Tableau, Excel

PROJECTS
Sales dashboard`);
});

test("a Skills section is created before the first section when missing", () => {
  const result = addConfirmedSkills("Ravi\nravi@example.com\n\nEducation\nB.Sc 2024", ["Excel"]);
  assert.equal(result.text, "Ravi\nravi@example.com\n\nSkills\nExcel\n\nEducation\nB.Sc 2024");
});

test("developer and Firebase errors become friendly sign-in copy", () => {
  const configError = friendlyApiError(new Error("Social sign-in is not configured yet. Add the Firebase web app settings to .env.local"));
  assert.equal(configError.action, "signin");
  assert.doesNotMatch(configError.message, /firebase|\.env/i);
  assert.equal(friendlyApiError({ code: "QUOTA_EXHAUSTED", message: "x" }).action, "upgrade");
  assert.match(friendlyApiError({ code: "QUOTA_EXHAUSTED" }).message, /1st of every month/);
  assert.equal(friendlyApiError(new TypeError("Failed to fetch")).action, "retry");
  assert.doesNotMatch(friendlyApiError(new SyntaxError("Failed to execute 'json' on 'Response'")).message, /json/i);
  assert.equal(friendlyApiError({ code: "INVALID_REQUEST", message: "Paste a job description with at least 40 characters." }).message, "Paste a job description with at least 40 characters.");
});
