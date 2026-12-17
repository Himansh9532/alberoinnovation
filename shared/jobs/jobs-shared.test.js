import assert from "node:assert/strict";
import test from "node:test";
import { compareLocation, detectStatedWorkMode, detectWorkMode, isValidLocationId, normalizeLocation, searchLocationsFor } from "./locations.js";
import { canonicalSkill, normalizeEmploymentType, profileSearchTitles, scoreJob } from "./match-engine.js";
import { DEFAULT_MATCH_WEIGHTS, resolveMatchWeights } from "./match-weights.js";
import { familyOf, normalizeTitle, relatedTitles, seniorityLevel, titleSimilarity } from "./titles.js";

const analyst = {
  currentTitle: "Data Analyst",
  previousTitles: ["MIS Executive"],
  targetTitles: ["Data Analyst", "BI Analyst"],
  relatedTitles: ["Reporting Analyst"],
  skills: ["SQL", "python", "PowerBI", "Excel", "Tableau"],
  experienceYears: 3,
  degreeLevel: 2,
  degreeLabel: "Bachelor's",
  certifications: [],
  industries: ["Fintech"],
  preferences: { locations: ["region:delhi-ncr", "remote:india"], workModes: ["remote", "hybrid", "onsite"], employmentTypes: ["full-time"], salaryMin: 600000 },
};

const seniorAnalystJob = {
  title: "Senior Data Analyst",
  company: "Acme Fintech",
  location: "Noida, Uttar Pradesh",
  description: "We are hiring a Senior Data Analyst. Requirements: 3+ years of experience with SQL, Python, Power BI, Excel and Tableau. Experience with Snowflake is required. Bachelor's degree in Computer Science or related field.",
  employmentType: "full-time",
  salaryMax: 1500000,
};

test("titles normalise abbreviations, seniority and posting qualifiers", () => {
  assert.equal(normalizeTitle("Sr. Power BI Developer - Remote (3-5 yrs)"), "power bi developer");
  assert.equal(normalizeTitle("Front-End Dev"), "frontend developer");
  assert.equal(familyOf("Business Intelligence Analyst").id, "data-analyst");
  assert.equal(familyOf("Senior Software Engineer").id, "fullstack");
  assert.equal(familyOf("Graduate Engineer Trainee"), null, "a generic leftover word must not claim a family");
  assert.equal(seniorityLevel("Senior Data Analyst"), 3);
  assert.equal(seniorityLevel("Data Analyst Intern"), 0);
  assert.equal(seniorityLevel("Data Analyst"), 2);
});

test("title similarity understands equivalent and adjacent roles", () => {
  assert.equal(titleSimilarity("Data Analyst", "Senior Data Analyst"), 1);
  assert.equal(titleSimilarity("Data Analyst", "BI Analyst"), 0.85);
  assert.equal(titleSimilarity("Data Analyst", "Business Analyst"), 0.6);
  assert.equal(titleSimilarity("Software Engineer", "Mechanical Engineer"), 0, "a shared generic word is not similarity");
  assert.equal(titleSimilarity("Data Analyst", ""), 0);
  const related = relatedTitles("Data Analyst");
  assert.ok(related.includes("BI Analyst") && related.includes("Power BI Developer"));
  assert.ok(!related.includes("Data Analyst"));
});

test("locations normalise aliases, NCR and remote scopes", () => {
  assert.deepEqual(normalizeLocation("Gurgaon, Haryana").cities, ["Gurugram"]);
  assert.deepEqual(normalizeLocation("Bangalore / Bengaluru").cities, ["Bengaluru"]);
  assert.ok(normalizeLocation("Delhi NCR").cities.includes("Noida"));
  const usRemote = normalizeLocation("Remote - USA only");
  assert.equal(usRemote.remote, true);
  assert.deepEqual(usRemote.countries, ["United States"]);
  assert.equal(detectWorkMode("Data Analyst (Hybrid)"), "hybrid");
  assert.equal(detectWorkMode("Data Analyst", "Pune"), null, "unstated work mode stays unknown");
  assert.ok(isValidLocationId("city:Pune") && !isValidLocationId("city:Atlantis"));
  assert.deepEqual(searchLocationsFor(["region:delhi-ncr", "city:Pune", "remote:india"]), ["Delhi", "Pune"]);
  assert.deepEqual(searchLocationsFor(["remote:india"]), [""]);
});

test("location comparison prefers listed cities and respects remote limits", () => {
  assert.equal(compareLocation({ location: "Gurgaon, Haryana" }, ["region:delhi-ncr"]).status, "match");
  assert.equal(compareLocation({ location: "Mumbai" }, ["city:Pune"]).status, "nearby");
  assert.equal(compareLocation({ location: "Chennai" }, ["city:Pune"]).status, "mismatch");
  assert.equal(compareLocation({ location: "Remote", workMode: "remote" }, ["remote:india"]).status, "remote");
  assert.equal(compareLocation({ location: "Remote - USA only", workMode: "remote" }, ["remote:india"]).status, "mismatch");
  assert.equal(compareLocation({ location: "Remote — LATAM, Europe, USA, Canada, APAC", workMode: "remote" }, ["remote:india"]).status, "remote");
  assert.notEqual(compareLocation({ location: "Singapore, Asia", workMode: "onsite" }, ["country:India"]).status, "match", "a region name never places an on-site job in India");
  assert.equal(compareLocation({ location: "Pune" }, []).status, "unknown");
});

test("remote roles limited to a place we don't recognise are not called open to India", () => {
  for (const location of ["Remote - California", "Remote - Mexico", "US-Remote, Chicago, Atlanta", "Remote - USA"]) {
    assert.equal(compareLocation({ title: "Data Analyst", location, workMode: "remote" }, ["remote:india"]).status, "mismatch", location);
  }
  for (const location of ["", "Remote", "Fully remote", "Worldwide", "Work from anywhere in the world", "Remote, APAC", "Remote - India", "Remote, Canada; Remote, India"]) {
    assert.equal(compareLocation({ title: "Data Analyst", location, workMode: "remote" }, ["remote:india"]).status, "remote", location);
  }
});

test("a title reduced to one generic word does not match every title containing it", () => {
  assert.ok(titleSimilarity("Executive Assistant", "Accounts Executive") < 0.5);
  assert.ok(titleSimilarity("Backend Developer, Payments", "Backend Developer") >= 0.9);
});

test("unrecognised places: a mismatch for city preferences, undecided only for 'anywhere in India'", () => {
  // Found in a live run: foreign offices used to score as "unknown" (neutral) instead of outside the preferences.
  assert.equal(compareLocation({ location: "San Francisco, California / New York, New York", workMode: "hybrid" }, ["city:Bengaluru", "remote:india"]).status, "mismatch");
  assert.equal(compareLocation({ location: "Manesar" }, ["country:India"]).status, "unknown", "could be a small Indian town");
  assert.equal(compareLocation({ location: "Manesar", country: "India" }, ["country:India"]).status, "match", "India-only sources mark the country");
  assert.equal(compareLocation({ location: "Kohima, Nagaland" }, ["country:India"]).status, "match", "every state is recognised");
  assert.equal(compareLocation({ location: "" }, ["city:Pune"]).status, "unknown");
});

test("work mode comes from the description only when it is stated explicitly", () => {
  assert.equal(detectStatedWorkMode("We are a remote-first company with offices worldwide."), null);
  assert.equal(detectStatedWorkMode("Please note this is not a remote role."), null);
  assert.equal(detectStatedWorkMode("Work mode: Hybrid (3 days in office)"), "hybrid");
  assert.equal(detectStatedWorkMode("This role is fully remote within India."), "remote");
  assert.equal(detectStatedWorkMode("Workplace type - On-site"), "onsite");
  // Found in a live run: a San Francisco listing whose description mentioned "remote" was scored as a remote role.
  const result = scoreJob(analyst, { title: "Software Engineer, Growth", location: "San Francisco, California", description: "Notion is remote-friendly in spirit, but this team works from our SF office." });
  assert.equal(result.workMode, null);
  assert.equal(result.criteria.find((item) => item.id === "location").status, "weak");
});

test("career-page filtering excludes adjacent families such as accounting for analysts", () => {
  assert.ok(titleSimilarity("Senior Tax Accountant", "Data Analyst") < 0.5);
  assert.ok(titleSimilarity("Product Manager I", "Business Analyst") < 0.8);
  assert.ok(titleSimilarity("Software Engineer, Trust & Safety", "Software Engineer") >= 0.8);
});

test("weights resolve overrides and reject invalid input", () => {
  assert.deepEqual(resolveMatchWeights(undefined), DEFAULT_MATCH_WEIGHTS);
  assert.deepEqual(resolveMatchWeights("not json"), DEFAULT_MATCH_WEIGHTS);
  assert.deepEqual(resolveMatchWeights({ salary: 10 }), DEFAULT_MATCH_WEIGHTS);
  assert.deepEqual(resolveMatchWeights({ title: -1 }), DEFAULT_MATCH_WEIGHTS);
  const doubled = resolveMatchWeights('{"title":50,"skills":50,"experience":40,"location":30,"education":20,"industry":10}');
  assert.deepEqual(doubled, DEFAULT_MATCH_WEIGHTS);
  const titleOnly = resolveMatchWeights({ title: 100, skills: 0, experience: 0, location: 0, education: 0, industry: 0 });
  assert.equal(titleOnly.title, 100);
});

test("helpers canonicalise skills, employment types and search titles", () => {
  assert.equal(canonicalSkill("powerbi"), "Power BI");
  assert.equal(canonicalSkill("Underwater Basket Weaving"), "Underwater Basket Weaving");
  assert.equal(normalizeEmploymentType("full_time"), "full-time");
  assert.equal(normalizeEmploymentType("Summer Internship"), "internship");
  assert.equal(normalizeEmploymentType("Permanent"), "full-time");
  assert.equal(normalizeEmploymentType(""), null);
  assert.deepEqual(profileSearchTitles(analyst), ["Data Analyst", "BI Analyst", "Reporting Analyst"]);
});

test("a strongly matching job scores high with evidence and flags the missing skill", () => {
  const result = scoreJob(analyst, seniorAnalystJob);
  assert.ok(result.score >= 85, `expected a strong score, got ${result.score}`);
  assert.equal(result.band, "strong");
  assert.deepEqual([...result.matchedSkills].sort(), ["Excel", "Power BI", "Python", "SQL", "Tableau"]);
  assert.deepEqual(result.missingSkills, ["Snowflake"]);
  assert.ok(result.concerns.some((concern) => /Snowflake/.test(concern)));
  assert.match(result.summary, /^Strong match: matches your target designation/);
});

test("criteria without evidence stay unknown instead of being guessed", () => {
  const result = scoreJob(analyst, { title: "Data Analyst", company: "Unknown Co", location: "", description: "" });
  const byId = Object.fromEntries(result.criteria.map((item) => [item.id, item]));
  assert.equal(byId.skills.status, "unknown");
  assert.equal(byId.education.status, "unknown");
  assert.equal(byId.experience.status, "unknown");
  assert.equal(result.confidence, "low");
  assert.ok(result.score < 80, "a title-only match must not look like a strong match");
  assert.deepEqual(result.matchedSkills, []);
});

test("unrelated, under-qualified and out-of-preference jobs score low with concerns", () => {
  const result = scoreJob(analyst, {
    title: "Senior Mechanical Design Engineer",
    company: "Heavy Industries",
    location: "Chennai, Tamil Nadu",
    description: "Minimum 8 years of experience in SolidWorks and AutoCAD. B.Tech Mechanical required. Contract position.",
    employmentType: "contract",
    salaryMax: 400000,
  });
  assert.equal(result.band, "weak");
  assert.ok(result.concerns.some((concern) => /contract/.test(concern)));
  assert.ok(result.concerns.some((concern) => /below your minimum/.test(concern)));
});

test("a work mode outside the candidate's preferences is penalised", () => {
  const remoteOnly = { ...analyst, preferences: { ...analyst.preferences, workModes: ["remote"] } };
  const result = scoreJob(remoteOnly, { ...seniorAnalystJob, title: "Data Analyst (On-site)" });
  const location = result.criteria.find((item) => item.id === "location");
  assert.ok(location.value <= 0.3);
  assert.match(location.detail, /onsite/);
});
