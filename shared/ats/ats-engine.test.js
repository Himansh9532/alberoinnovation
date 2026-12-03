import test from "node:test";
import assert from "node:assert/strict";
import { analyzeAts, parseJobDescription } from "./ats-engine.js";

const NOW = new Date("2026-12-01T00:00:00Z");

const STRONG_RESUME = `Priya Sharma
Data Analyst | SQL | Python | Power BI
priya.sharma@gmail.com | +91 98765 43210 | linkedin.com/in/priya-sharma | Pune

Summary
Data Analyst with 2 years of experience in SQL, Python and Power BI, building dashboards that cut reporting time by 40%.

Experience
Data Analyst, Acme Retail Pvt Ltd — Pune
Jul 2024 – Present
• Built 12 Power BI dashboards tracking sales KPIs for 40 stores, reducing manual reporting by 15 hours per week.
• Wrote SQL queries on PostgreSQL to analyse 2M+ transactions and identify a 9% revenue leak.
• Automated weekly Excel reports with Python and Pandas, saving 6 hours per week.
• Presented findings to stakeholders and regional managers every month.

Analytics Intern, Insight Labs — Remote
Jan 2024 – Jun 2024
• Cleaned and visualised survey data for 3,000 users using Python and Tableau.
• Performed A/B testing analysis for 2 marketing campaigns, improving conversion by 12%.

Projects
Customer Churn Dashboard — Power BI, SQL
• Designed a churn dashboard on 50,000 customer records with drill-down by region.

Education
B.Tech in Computer Science, XYZ Institute of Technology, Pune
2020 – 2024 | CGPA: 8.4/10

Skills
SQL, PostgreSQL, Python, Pandas, Power BI, Tableau, Excel, Statistics, Data Visualization, A/B Testing

Certifications
Google Data Analytics Professional Certificate
`;

const DATA_ANALYST_JD = `Data Analyst
Bengaluru | Hybrid

About us
We are a fast-growing fintech founded 10 years ago serving millions of customers.

Responsibilities
- Build and maintain dashboards in Power BI to track business KPIs
- Write complex SQL queries to extract and analyse data
- Partner with stakeholders to define metrics and run A/B testing
- Automate recurring reports using Python

Requirements
- 1-3 years of experience as a Data Analyst
- Strong proficiency in SQL and Python
- Hands-on experience with Power BI or Tableau
- Bachelor's degree in Computer Science, Statistics or a related field
- Excellent communication skills

Nice to have
- Experience with Snowflake or BigQuery
- Knowledge of Airflow is a plus
`;

test("parses JD requirements, tiers and boilerplate", () => {
  const job = parseJobDescription(DATA_ANALYST_JD);
  assert.equal(job.title, "Data Analyst");
  assert.equal(job.minYears, 1); // "1-3 years" → minimum 1
  assert.equal(job.education.level, 2);
  assert.ok(job.education.fields.includes("Computer Science"));
  const byTerm = Object.fromEntries(job.hardSkills.map((skill) => [skill.term, skill]));
  assert.equal(byTerm.SQL.tier, "required");
  assert.equal(byTerm.Python.tier, "required");
  assert.equal(byTerm.Snowflake.tier, "preferred");
  assert.equal(byTerm.Airflow.tier, "preferred");
  assert.ok(job.softSkills.some((skill) => skill.term === "Communication"));
  // "founded 10 years ago" must not become an experience requirement.
  assert.ok(job.minYears < 10);
});

test("strong, well-matched resume scores in the top band", () => {
  const result = analyzeAts({ resumeText: STRONG_RESUME, jobDescription: DATA_ANALYST_JD, meta: { kind: "pdf", pages: 1 }, now: NOW });
  assert.ok(result.score >= 80, `expected >= 80, got ${result.score}`);
  assert.equal(result.job.titleStatus, "exact");
  assert.ok(result.resume.experienceYears >= 2.3 && result.resume.experienceYears <= 3.1, `years ${result.resume.experienceYears}`);
  assert.equal(result.resume.degreeLevel, 2);
  assert.equal(result.resume.cgpa, 8.4);
  assert.equal(result.knockouts.filter((item) => item.id === "required-skills").length, 0);
  const sql = result.keywords.hard.find((item) => item.term === "SQL");
  assert.equal(sql.status, "matched");
  assert.equal(sql.inContext, true);
  const snowflake = result.keywords.hard.find((item) => item.term === "Snowflake");
  assert.equal(snowflake.status, "missing");
  assert.equal(result.breakdown.reduce((sum, item) => sum + item.max, 0), 100);
});

test("weak resume for the same JD scores low and lists what is missing", () => {
  const weak = `Rahul Verma
rahul@gmail.com
Career Objective
To work in a challenging environment in an esteemed organisation.
Education
B.Com, ABC College, 2023
Skills
MS Word, Communication, Hardworking, team player
Personal Details
Date of Birth: 01/01/2001
Father's Name: Mr. Verma
Declaration
I hereby declare that the above information is true.`;
  const result = analyzeAts({ resumeText: weak, jobDescription: DATA_ANALYST_JD, now: NOW });
  assert.ok(result.score < 45, `expected < 45, got ${result.score}`);
  const missing = result.keywords.hard.filter((item) => item.status === "missing").map((item) => item.term);
  for (const skill of ["SQL", "Python", "Power BI"]) assert.ok(missing.includes(skill), `${skill} should be missing`);
  assert.ok(result.knockouts.some((item) => item.id === "required-skills"));
  assert.ok(result.checks.some((check) => check.id === "personal-details"));
  assert.ok(result.checks.some((check) => check.id === "declaration"));
  assert.equal(result.recommendations[0].priority, "critical");
});

test("related skills earn partial credit but are flagged", () => {
  const jd = `Backend Developer\nRequirements\n- 2+ years building REST APIs with Node.js\n- Strong experience with PostgreSQL and Docker\n- Deploy services on AWS\n- Bachelor's degree in Computer Science`;
  const resume = STRONG_RESUME.replace(/PostgreSQL/g, "MySQL");
  const result = analyzeAts({ resumeText: resume, jobDescription: jd, now: NOW });
  const pg = result.keywords.hard.find((item) => item.term === "PostgreSQL");
  assert.equal(pg.status, "related");
  assert.deepEqual(pg.relatedTo, ["MySQL"]);
});

test("Indian campus eligibility knockouts: CGPA and batch", () => {
  const jd = `Graduate Engineer Trainee\nEligibility\n- B.E./B.Tech in CSE, IT or ECE\n- 2026 batch only\n- Minimum 7.5 CGPA, no active backlogs\nRequirements\n- Good knowledge of Java, SQL and data structures\n- Strong communication skills\nResponsibilities\n- Develop and test software modules in Java.`;
  const resume = `Aman Gupta\naman.g@gmail.com | +91 91234 56789\nEducation\nB.Tech in Computer Science, ABC Engineering College\n2020 – 2024\nCGPA: 6.9/10\nSkills\nJava, SQL, Data Structures, Git\nProjects\n• Built a library management system in Java with MySQL serving 200 users.`;
  const result = analyzeAts({ resumeText: resume, jobDescription: jd, now: NOW });
  const ids = result.knockouts.map((item) => item.id);
  assert.ok(ids.includes("cgpa"), `knockouts: ${ids}`);
  assert.ok(ids.includes("batch"), `knockouts: ${ids}`);
  assert.ok(result.score <= 60);
});

test("ambiguous short skills need list context", () => {
  const jd = `Software Engineer\nRequirements\n- Proficiency in Go, Python and C++\n- 2+ years of experience`;
  const job = parseJobDescription(jd);
  assert.ok(job.hardSkills.some((skill) => skill.term === "Go"));
  const prose = analyzeAts({ resumeText: `${STRONG_RESUME}\nI want to go further and excel at my work.`, jobDescription: jd, now: NOW });
  assert.equal(prose.keywords.hard.find((item) => item.term === "Go").status, "missing");
});

test("parse risks from extraction metadata and text", () => {
  const result = analyzeAts({
    resumeText: `${STRONG_RESUME}\n E X P E R I E N C E\n email  phone  web`,
    jobDescription: DATA_ANALYST_JD,
    meta: { kind: "pdf", multiColumn: true, hasImages: true },
    now: NOW,
  });
  const ids = result.checks.filter((check) => check.status !== "pass").map((check) => check.id);
  for (const id of ["columns", "images", "icons", "letter-spacing"]) assert.ok(ids.includes(id), `${id} missing from ${ids}`);
});

test("unreadable resume is capped", () => {
  const result = analyzeAts({ resumeText: "Scanned", jobDescription: DATA_ANALYST_JD, meta: { kind: "pdf", requiresOcr: true }, now: NOW });
  assert.ok(result.score <= 20);
  assert.ok(result.knockouts.some((item) => item.id === "unreadable"));
});

test("works without a job description (general readiness)", () => {
  const result = analyzeAts({ resumeText: STRONG_RESUME, now: NOW });
  assert.equal(result.hasJobDescription, false);
  assert.ok(result.score >= 75, `got ${result.score}`);
  assert.equal(result.breakdown.reduce((sum, item) => sum + item.max, 0), 100);
});

test("suggestions include a summary and bullet ideas for gaps", () => {
  const result = analyzeAts({ resumeText: STRONG_RESUME, jobDescription: DATA_ANALYST_JD, now: NOW });
  assert.match(result.suggestions.summary, /Data Analyst/);
  assert.ok(result.suggestions.skillsSection.length > 0);
  assert.ok(Array.isArray(result.keywordTable) && result.keywordTable.length > 0);
});

test("extra skills from a caller catalogue are recognised", () => {
  const jd = `Analytics Engineer\nRequirements\n- Experience with Metabase dashboards and SQL\n- 1+ years of experience`;
  const result = analyzeAts({ resumeText: STRONG_RESUME, jobDescription: jd, extraSkills: ["Metabase"], now: NOW });
  assert.ok(result.keywords.hard.some((item) => item.term === "Metabase" && item.status === "missing"));
});

test("job titles are cleaned of posting qualifiers but keep specialisations", async () => {
  const { cleanJobTitle } = await import("./ats-engine.js");
  assert.equal(cleanJobTitle("Software Developer - Fresher (0-1 years) | Bengaluru"), "Software Developer");
  assert.equal(cleanJobTitle("Graduate Engineer Trainee - 2026 Batch"), "Graduate Engineer Trainee");
  assert.equal(cleanJobTitle("Sales Executive - Pune, Maharashtra"), "Sales Executive");
  assert.equal(cleanJobTitle("Software Engineer - Backend"), "Software Engineer - Backend");
  assert.equal(cleanJobTitle("Senior Product Manager - Payments"), "Senior Product Manager - Payments");
});

test("hackathon headings are recognised as a section", async () => {
  const { parseSections } = await import("./ats-engine.js");
  const sections = parseSections("Name\nHACKATHONS & EXTRA-CURRICULAR\nWinner, Smart India Hackathon 2024");
  assert.ok(sections.names.includes("leadership"));
});
