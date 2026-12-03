import assert from "node:assert/strict";
import test from "node:test";
import { parseResumeBuilderText } from "./resume-builder-import.js";

test("imports markdown resume headings, contacts, headline, and section content", () => {
  const result = parseResumeBuilderText(`# HIMANSHU GUPTA
**AI & Machine Learning | Data Science | Data Analytics | Technical Trainer**

Phone: +91 9532696131
Email: [himanshugupta95326@gmail.com](mailto:himanshugupta95326@gmail.com)
LinkedIn: linkedin.com/in/Himanshu
GitHub: github.com/Himansh9532

## PROFESSIONAL SUMMARY
AI and Data Science professional with hands-on experience.

## TECHNICAL SKILLS
**Programming Languages:** Python, SQL

## PROFESSIONAL EXPERIENCE
### CADD Centre Training Services Pvt. Ltd., Jaipur
- Deliver practical training.

## PROFESSIONAL CERTIFICATES
Excel for Business

## CAREER OBJECTIVE
To contribute as an AI/ML Engineer.`);

  assert.equal(result.error, "");
  assert.equal(result.profile.name, "HIMANSHU GUPTA");
  assert.equal(result.profile.headline, "AI & Machine Learning | Data Science | Data Analytics | Technical Trainer");
  assert.equal(result.profile.phone, "+91 9532696131");
  assert.equal(result.profile.email, "himanshugupta95326@gmail.com");
  assert.equal(result.profile.linkedin, "linkedin.com/in/Himanshu");
  assert.equal(result.profile.github, "github.com/Himansh9532");
  assert.equal(result.profile.summary, "AI and Data Science professional with hands-on experience.\n\nTo contribute as an AI/ML Engineer.");
  assert.equal(result.profile.skills, "**Programming Languages:** Python, SQL");
  assert.equal(result.profile.experience, "**CADD Centre Training Services Pvt. Ltd., Jaipur**\n- Deliver practical training.");
  assert.equal(result.profile.certifications, "Excel for Business");
  assert.equal(result.profile["custom:CAREER OBJECTIVE"], undefined);
  assert.equal(result.profile.experienceEntries.length, 0);
});

test("maps common heading variations and combines duplicate sections", () => {
  const result = parseResumeBuilderText(`PROFILE
First summary.

PROFESSIONAL SUMMARY
Second summary.

ACADEMIC BACKGROUND
Degree`);

  assert.deepEqual(result.sections.map(({ key }) => key), ["summary", "education"]);
  assert.equal(result.profile.summary, "First summary.\n\nSecond summary.");
  assert.equal(result.profile.education, "Degree");
});

test("recognizes title-case section headings in tailored resume drafts", () => {
  const result = parseResumeBuilderText(`Himanshu Gupta
AI & Machine Learning
Phone: +91 9532696131

Professional Summary
AI and Data Science professional.

Technical Skills
Python, SQL

Work Experience
Technical Trainer`);

  assert.deepEqual(result.sections.map(({ key }) => key), ["summary", "skills", "experience"]);
  assert.equal(result.profile.summary, "AI and Data Science professional.");
  assert.equal(result.profile.skills, "Python, SQL");
  assert.equal(result.profile.experience, "Technical Trainer");
});

test("returns a clear error for empty input", () => {
  assert.equal(parseResumeBuilderText(" \n ").error, "Paste resume text to import.");
});

test("an ALL-CAPS name stays the name and fresher headings map to standard sections", () => {
  const result = parseResumeBuilderText(`PRIYA SHARMA
B.Tech Computer Science | Aspiring Software Developer
Email: priya.sharma@example.com | Phone: +91 98765 43210
LinkedIn: linkedin.com/in/priyasharma | GitHub: github.com/priyasharma

CAREER OBJECTIVE
Final-year B.Tech CSE student.

EDUCATION
B.Tech, VIT, 2021-2025, CGPA 8.4/10

ACADEMIC PROJECTS
Smart Invoice Generator (React)

INTERNSHIPS
Software Intern, Infosys, May 2024 - July 2024

POSITIONS OF RESPONSIBILITY
Treasurer, Coding Club

HOBBIES
Chess`);

  assert.equal(result.profile.name, "PRIYA SHARMA");
  assert.equal(result.profile.headline, "B.Tech Computer Science | Aspiring Software Developer");
  assert.equal(result.profile.email, "priya.sharma@example.com");
  assert.equal(result.profile.phone, "+91 98765 43210");
  assert.equal(result.profile.github, "github.com/priyasharma");
  assert.deepEqual(result.sections.map(({ key }) => key), ["summary", "education", "projects", "internships", "responsibilities", "custom:Hobbies"]);
  assert.equal(result.sections.find(({ key }) => key === "responsibilities").label, "Positions of Responsibility");
  assert.equal(result.profile.summary, "Final-year B.Tech CSE student.");
  assert.equal(result.profile.projects, "Smart Invoice Generator (React)");
});

test("standard section keys are lowercase ids so the builder never offers duplicates", () => {
  const result = parseResumeBuilderText(`Ravi Kumar
ravi@example.com

Skills
Python

Education
B.Sc, 2024`);
  assert.deepEqual(result.sections.map(({ key, label }) => [key, label]), [["skills", "Skills"], ["education", "Education"]]);
});

test("tailored drafts become a document model for preview and export", async () => {
  const { buildModelFromText } = await import("./resume-builder-import.js");
  const model = buildModelFromText("Asha Verma\nEmail: asha@example.com\n\nSkills\nPython, SQL\n\nAcademic Projects\n- Sales dashboard");
  assert.equal(model.name, "Asha Verma");
  assert.deepEqual(model.contacts, [{ key: "email", label: "Email", value: "asha@example.com" }]);
  assert.deepEqual(model.sections.map(({ id }) => id), ["skills", "projects"]);
});
