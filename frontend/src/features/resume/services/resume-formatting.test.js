import assert from "node:assert/strict";
import test from "node:test";
import { parseResumeContentLine } from "./resume-formatting.js";

test("bolds skill category labels before their colon", () => {
  assert.deepEqual(parseResumeContentLine("Programming Languages: Python, SQL", "skills"), [
    { text: "Programming Languages:", bold: true },
    { text: " Python, SQL" },
  ]);
});

test("retains explicit markdown emphasis on resume content", () => {
  assert.deepEqual(parseResumeContentLine("**CADD Centre Training Services Pvt. Ltd.**, Jaipur", "experience"), [
    { text: "CADD Centre Training Services Pvt. Ltd.", bold: true },
    { text: ", Jaipur", bold: false },
  ]);
});

test("does not infer skill labels outside the skills section", () => {
  assert.deepEqual(parseResumeContentLine("Led a team: 5 engineers", "experience"), [
    { text: "Led a team: 5 engineers", bold: false },
  ]);
});

test("contact links, bullet/tab splitting and file names", async () => {
  const { getResumeContactHref, splitResumeLine, resumeFileName } = await import("./resume-formatting.js");
  assert.equal(getResumeContactHref("email", "a@b.in"), "mailto:a@b.in");
  assert.equal(getResumeContactHref("phone", "+91 98765 43210"), "tel:+919876543210");
  assert.equal(getResumeContactHref("linkedin", "linkedin.com/in/x"), "https://linkedin.com/in/x");
  assert.equal(getResumeContactHref("linkedin", "javascript:alert(1)"), "");
  assert.deepEqual(splitResumeLine("- Built an app"), { bullet: true, left: "Built an app", right: "" });
  assert.deepEqual(splitResumeLine("**Intern**, Acme\tJun 2024 – Aug 2024"), { bullet: false, left: "**Intern**, Acme", right: "Jun 2024 – Aug 2024" });
  assert.equal(resumeFileName("Priya Sharma"), "priya-sharma-resume.docx");
  assert.equal(resumeFileName(""), "my-resume.docx");
});
