import assert from "node:assert/strict";
import test from "node:test";
import { aggregateListings, dedupeListings } from "./aggregator.js";
import { careerPagesConnector, parseCareerBoards, resolveCareerBoards } from "./connectors/career-pages.js";
import { UNAVAILABLE_SOURCES } from "./connectors/catalog.js";
import { ConnectorError, createCache, fetchJson } from "./connectors/http.js";
import { normalizeJoobleJobs } from "./connectors/jooble.js";
import { normalizeRemotiveJobs, remotiveConnector } from "./connectors/remotive.js";
import { handleJobDiscover, handleJobProfile, handleJobSources, handleSavedJobs, rankListings, sanitizeSavedJob, savedJobId } from "./discovery-api.js";
import { buildDraftProfile, deterministicFacts, groundExtraction, sanitizeProfile } from "./job-profile.js";
import { htmlToText, makeListing } from "./listing.js";

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = body; },
  };
}

function jsonResponse(payload, status = 200, headers = {}) {
  return { ok: status >= 200 && status < 300, status, headers: { get: (name) => headers[name.toLowerCase()] ?? null }, json: async () => payload };
}

const RESUME = `Priya Sharma
priya.sharma@example.com | +91 98765 43210 | Noida

PROFESSIONAL SUMMARY
Data Analyst with 3 years of experience in SQL, Python and Power BI dashboards for fintech clients.

WORK EXPERIENCE
Data Analyst — Paytm, Noida
Jan 2023 – Present
• Built Power BI dashboards tracking 2M+ transactions using SQL and Python.
• Automated weekly MIS reports in Excel, saving 6 hours a week.

MIS Executive — HCL Technologies, Noida
Jun 2021 – Dec 2022
• Prepared daily MIS reports in Excel and Tableau for 40 managers.

EDUCATION
B.Tech in Computer Science, AKTU, 2021

SKILLS
SQL, Python, Power BI, Excel, Tableau, Pandas

CERTIFICATIONS
Microsoft Certified: Power BI Data Analyst Associate`;

test("endpoints enforce methods and sign-in without leaking configuration details", async () => {
  for (const [handler, method] of [[handleJobProfile, "DELETE"], [handleJobDiscover, "GET"], [handleJobSources, "POST"], [handleSavedJobs, "POST"]]) {
    const response = createResponse();
    await handler({ method, headers: {} }, response);
    assert.equal(response.statusCode, 405);
  }
  for (const [handler, method] of [[handleJobProfile, "GET"], [handleJobDiscover, "POST"], [handleJobSources, "GET"], [handleSavedJobs, "GET"]]) {
    const response = createResponse();
    await handler({ method, headers: {}, url: "/api/jobs/x" }, response);
    assert.equal(response.statusCode, 401);
    assert.doesNotMatch(JSON.parse(response.body).error, /firebase|\.env|payment/i);
  }
});

test("listings normalise HTML, URLs, salaries and unknown fields without inventing data", () => {
  assert.equal(htmlToText("&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;&lt;ul&gt;&lt;li&gt;SQL&lt;/li&gt;&lt;/ul&gt;"), "Hello & welcome\n\n• SQL");
  const listing = makeListing({ source: "x", sourceLabel: "X", id: "1", title: "<b>Data Analyst</b>", url: "http://example.com/job", location: "Pune", salaryMin: 900000, salaryMax: 500000 });
  assert.equal(listing.title, "Data Analyst");
  assert.equal(listing.url, "https://example.com/job");
  assert.equal(listing.company, "Company not listed");
  assert.deepEqual([listing.salaryMin, listing.salaryMax], [500000, 900000]);
  assert.equal(listing.employmentType, null);
  assert.equal(listing.workMode, null);
  assert.equal(makeListing({ source: "x", title: "No URL" }), null);
  assert.equal(makeListing({ source: "x", title: "Bad URL", url: "javascript:alert(1)" }), null);
});

test("connector parsers keep only links to the source's own domain", () => {
  const remotive = normalizeRemotiveJobs({ jobs: [
    { id: 1, url: "https://remotive.com/remote-jobs/data/analyst-1", title: "Data Analyst", company_name: "Acme", candidate_required_location: "India", job_type: "full_time", description: "<p>SQL</p>", publication_date: "2026-11-30T10:00:00" },
    { id: 2, url: "https://evil.example.com/x", title: "Data Analyst", company_name: "Bad" },
  ] });
  assert.equal(remotive.length, 1);
  assert.equal(remotive[0].workMode, "remote");
  assert.equal(remotive[0].employmentType, "full-time");
  assert.equal(remotive[0].location, "Remote — India");
  const jooble = normalizeJoobleJobs({ jobs: [{ id: 7, title: "BI Analyst", link: "https://jooble.org/desc/7", company: "Beta", location: "Pune", snippet: "Power BI", type: "Full-time" }, { id: 8, title: "x", link: "https://other.example/8" }] });
  assert.equal(jooble.length, 1);
  assert.throws(() => normalizeRemotiveJobs({}), ConnectorError);
});

test("career boards config rejects bad entries and filters openings by title relevance", async () => {
  assert.deepEqual(parseCareerBoards('[{"ats":"greenhouse","board":"acme","company":"Acme"},{"ats":"workday","board":"x"},{"ats":"lever","board":"../etc"}]'), [{ ats: "greenhouse", board: "acme", company: "Acme" }]);
  assert.deepEqual(parseCareerBoards("not json"), []);
  careerPagesConnector.resetCache();
  const fetchImpl = async (url) => {
    assert.match(String(url), /^https:\/\/boards-api\.greenhouse\.io\/v1\/boards\/acme\/jobs\?content=true$/);
    return jsonResponse({ jobs: [
      { id: 11, title: "BI Analyst", absolute_url: "https://boards.greenhouse.io/acme/jobs/11", location: { name: "Bengaluru" }, content: "&lt;p&gt;Power BI&lt;/p&gt;", updated_at: "2026-11-30T00:00:00Z" },
      { id: 12, title: "Mechanical Engineer", absolute_url: "https://boards.greenhouse.io/acme/jobs/12", location: { name: "Pune" } },
    ] });
  };
  const env = { JOB_CAREER_BOARDS: '[{"ats":"greenhouse","board":"acme","company":"Acme"}]' };
  const { jobs } = await careerPagesConnector.search({ titles: ["Data Analyst"], locations: [] }, { env, fetchImpl });
  assert.deepEqual(jobs.map((job) => job.title), ["BI Analyst"]);
  assert.equal(jobs[0].company, "Acme");
  assert.equal(jobs[0].description, "Power BI");
});

test("built-in employer boards are used when none are configured, and [] turns them off", () => {
  assert.ok(resolveCareerBoards({}).length >= 15);
  assert.ok(resolveCareerBoards({ JOB_CAREER_BOARDS: "" }).every((board) => board.indiaOnly));
  assert.deepEqual(resolveCareerBoards({ JOB_CAREER_BOARDS: "[]" }), []);
  assert.deepEqual(resolveCareerBoards({ JOB_CAREER_BOARDS: '[{"ats":"lever","board":"acme","company":"Acme"}]' }), [{ ats: "lever", board: "acme", company: "Acme" }]);
  assert.equal(careerPagesConnector.isConfigured({}), true, "career pages work without any configuration");
  assert.equal(careerPagesConnector.isConfigured({ JOB_CAREER_BOARDS: "[]" }), false);
});

test("default boards keep India and remote openings, and slow boards don't block the rest", async () => {
  careerPagesConnector.resetCache();
  const fetchImpl = async (url) => {
    if (String(url).includes("/boards/groww/")) {
      return jsonResponse({ jobs: [
        { id: 1, title: "Data Analyst", absolute_url: "https://boards.greenhouse.io/groww/jobs/1", location: { name: "Bengaluru, Karnataka, India" } },
        { id: 2, title: "Data Analyst", absolute_url: "https://boards.greenhouse.io/groww/jobs/2", location: { name: "Dublin, Ireland" } },
        { id: 3, title: "Data Analyst", absolute_url: "https://boards.greenhouse.io/groww/jobs/3", location: { name: "Remote" } },
        { id: 4, title: "Data Analyst", absolute_url: "https://boards.greenhouse.io/groww/jobs/4", location: { name: "Remote - California" } },
        { id: 5, title: "Data Analyst", absolute_url: "https://boards.greenhouse.io/groww/jobs/5", location: { name: "Remote - USA" } },
      ] });
    }
    return new Promise(() => {}); // every other default board hangs
  };
  const started = Date.now();
  const { jobs } = await careerPagesConnector.search({ titles: ["Data Analyst"], locations: [] }, { env: {}, fetchImpl, budgetMs: 150 });
  assert.ok(Date.now() - started < 1000, "returns at the deadline with the boards that finished");
  assert.deepEqual(jobs.map((job) => job.location).sort(), ["Bengaluru, Karnataka, India", "Remote"]);
  careerPagesConnector.resetCache();
  await assert.rejects(careerPagesConnector.search({ titles: ["Data Analyst"], locations: [] }, { env: {}, fetchImpl: () => new Promise(() => {}), budgetMs: 50 }), (error) => error.code === "TIMEOUT");
  careerPagesConnector.resetCache();
});

test("HTTP helper maps rate limits and failures; cache backs off and serves stale data", async () => {
  await assert.rejects(fetchJson("https://x.test", { fetchImpl: async () => jsonResponse({}, 429, { "retry-after": "30" }) }), (error) => error.code === "RATE_LIMITED" && error.retryAfterMs === 30000);
  await assert.rejects(fetchJson("https://x.test", { fetchImpl: async () => jsonResponse({}, 403) }), (error) => error.code === "AUTH_FAILED");
  await assert.rejects(fetchJson("https://x.test", { fetchImpl: async () => { throw new TypeError("fetch failed"); } }), (error) => error.code === "UPSTREAM_FAILED");
  const cache = createCache({ ttlMs: 60_000 });
  let calls = 0;
  assert.equal(await cache.get("k", async () => { calls += 1; return "fresh"; }), "fresh");
  assert.equal(await cache.get("k", async () => { calls += 1; return "again"; }), "fresh");
  assert.equal(await cache.get("k", async () => { throw new ConnectorError("slow down", "RATE_LIMITED", 60_000); }, { refresh: true }), "fresh");
  await assert.rejects(cache.get("other", async () => "never"), (error) => error.code === "RATE_LIMITED");
  assert.equal(calls, 1);
});

test("aggregator reports each source's status and merges duplicate listings", async () => {
  const job = (source, title, url, description = "") => makeListing({ source, sourceLabel: source, id: url, title, company: "Acme Pvt Ltd", location: "Bangalore", url, description });
  const connectors = [
    { id: "a", label: "A", isConfigured: () => true, search: async () => ({ jobs: [job("a", "Data Analyst", "https://a.test/1"), job("a", "BI Analyst", "https://a.test/2")] }) },
    { id: "b", label: "B", isConfigured: () => true, search: async () => ({ jobs: [job("b", "Data Analyst - Bangalore", "https://b.test/9", "Longer description with SQL"), job("b", "Sr. Data Analyst", "https://b.test/10")] }) },
    { id: "c", label: "C", isConfigured: () => true, search: async () => { throw new ConnectorError("down", "TIMEOUT"); } },
    { id: "d", label: "D", isConfigured: () => false, search: async () => ({ jobs: [] }) },
    { id: "e", label: "E", isConfigured: () => true, search: async () => ({ jobs: [] }) },
  ];
  const { jobs, sources } = await aggregateListings({ titles: ["Data Analyst"], locations: [] }, { connectors, enabled: (id) => id !== "e" });
  assert.equal(jobs.length, 3, "the same opening on two sources merges; a senior opening stays separate");
  const merged = jobs.find((item) => item.source === "a" && /Data Analyst/.test(item.title) && item.alsoOn.length);
  assert.deepEqual(merged.alsoOn, ["b"]);
  assert.equal(merged.description, "Longer description with SQL");
  assert.deepEqual(sources.map((item) => [item.id, item.status]), [["a", "ok"], ["b", "ok"], ["c", "error"], ["d", "not-configured"], ["e", "disabled"]]);
  assert.equal(dedupeListings([]).length, 0);
});

test("a slow source is cut off at the time budget without blocking the others", async () => {
  const fast = makeListing({ source: "f", sourceLabel: "F", id: "1", title: "Data Analyst", url: "https://f.test/1" });
  const connectors = [
    { id: "fast", label: "Fast", isConfigured: () => true, search: async () => ({ jobs: [fast] }) },
    { id: "slow", label: "Slow", isConfigured: () => true, search: () => new Promise((resolve) => setTimeout(() => resolve({ jobs: [] }), 500)) },
    { id: "late-fail", label: "Late", isConfigured: () => true, search: () => new Promise((_, reject) => setTimeout(() => reject(new Error("late")), 200)) },
  ];
  const started = Date.now();
  const { jobs, sources } = await aggregateListings({ titles: ["Data Analyst"], locations: [] }, { connectors, budgetMs: 50 });
  assert.ok(Date.now() - started < 400, "returns at the budget, not when the slowest source finishes");
  assert.deepEqual(jobs.map((job) => job.id), [fast.id]);
  assert.deepEqual(sources.map((item) => [item.id, item.status, item.code || ""]), [["fast", "ok", ""], ["slow", "error", "TIMEOUT"], ["late-fail", "error", "TIMEOUT"]]);
  await new Promise((resolve) => setTimeout(resolve, 600)); // late settlements must not throw unhandled rejections
});

test("Remotive results are limited to titles related to the candidate's", async () => {
  remotiveConnector.resetCache();
  const fetchImpl = async () => jsonResponse({ jobs: [
    { id: 1, url: "https://remotive.com/remote-jobs/1", title: "Senior Data Analyst", company_name: "A" },
    { id: 2, url: "https://remotive.com/remote-jobs/2", title: "Freelance Copywriter", company_name: "B", description: "Work with our data team" },
  ] });
  const { jobs } = await remotiveConnector.search({ titles: ["Data Analyst"], locations: ["remote:india"] }, { fetchImpl });
  assert.deepEqual(jobs.map((job) => job.title), ["Senior Data Analyst"]);
});

test("remote-only connector is skipped unless the candidate accepts remote work", async () => {
  const connectors = [remotiveConnector];
  const { sources } = await aggregateListings({ titles: ["Data Analyst"], locations: ["city:Pune"] }, { connectors, fetchImpl: async () => { throw new Error("should not fetch"); } });
  assert.equal(sources[0].status, "skipped");
});

test("profile validation enforces limits and requires a designation", () => {
  assert.ok(sanitizeProfile(null).error);
  assert.ok(sanitizeProfile({ skills: ["SQL"] }).error, "needs current or target designation");
  assert.ok(sanitizeProfile({ currentTitle: "Analyst", experienceYears: 99 }).error);
  assert.ok(sanitizeProfile({ currentTitle: "Analyst", preferences: { salaryMin: 900000, salaryMax: 100000 } }).error);
  const { profile } = sanitizeProfile({
    currentTitle: " Data  Analyst ",
    targetTitles: ["BI Analyst", "bi analyst", "<script>"],
    skills: ["powerbi", { evil: true }, "SQL"],
    experienceYears: "3",
    preferences: { locations: ["city:Noida", "city:Atlantis"], workModes: ["remote", "space"], employmentTypes: ["full-time", "gig"], salaryMin: 600000 },
  });
  assert.equal(profile.currentTitle, "Data Analyst");
  assert.deepEqual(profile.targetTitles, ["BI Analyst", "script"]);
  assert.deepEqual(profile.skills, ["Power BI", "SQL"]);
  assert.equal(profile.experienceYears, 3);
  assert.deepEqual(profile.preferences.locations, ["city:Noida"]);
  assert.deepEqual(profile.preferences.workModes, ["remote"]);
  assert.deepEqual(profile.preferences.employmentTypes, ["full-time"]);
});

test("extraction keeps resume facts and drops AI claims the resume does not support", () => {
  const facts = deterministicFacts(RESUME);
  assert.equal(facts.email, "priya.sharma@example.com");
  assert.ok(facts.experienceYears >= 3);
  assert.equal(facts.degreeLevel, 2);
  assert.ok(facts.skills.includes("Power BI"));
  const grounded = groundExtraction({
    fullName: "Priya Sharma",
    currentTitle: "Senior Data Scientist",
    currentCompany: "Paytm",
    employment: [{ title: "Data Analyst", company: "Paytm", start: "Jan 2023", end: "Present", current: true }, { title: "MIS Executive", company: "Google" }],
    primarySkills: ["SQL", "Power BI", "Snowflake"],
    certifications: ["Microsoft Certified: Power BI Data Analyst Associate", "AWS Solutions Architect"],
    industries: ["Fintech"],
    relatedTitles: ["BI Analyst", "Reporting Analyst"],
  }, RESUME);
  assert.equal(grounded.currentTitle, "", "a title not in the resume is dropped");
  assert.equal(grounded.employment[1].company, "", "an employer not in the resume is dropped");
  assert.equal(grounded.employment[1].title, "MIS Executive");
  assert.deepEqual(grounded.primarySkills, ["SQL", "Power BI"]);
  assert.deepEqual(grounded.certifications, ["Microsoft Certified: Power BI Data Analyst Associate"]);
  const draft = buildDraftProfile(facts, grounded);
  assert.equal(draft.currentTitle, "Data Analyst", "falls back to the current role in the grounded history");
  assert.deepEqual(draft.previousTitles, ["MIS Executive"]);
  assert.ok(draft.relatedTitles.includes("BI Analyst"));
  const offline = buildDraftProfile(facts, null);
  assert.equal(offline.currentTitle, "");
  assert.ok(offline.skills.includes("SQL"));
});

test("ranking scores listings best-first", () => {
  const profile = sanitizeProfile({ currentTitle: "Data Analyst", skills: ["SQL", "Power BI"], experienceYears: 3, preferences: { locations: ["city:Bengaluru"] } }).profile;
  const jobs = [
    makeListing({ source: "x", sourceLabel: "X", id: "1", title: "Mechanical Engineer", url: "https://x.test/1", location: "Chennai", description: "AutoCAD required." }),
    makeListing({ source: "x", sourceLabel: "X", id: "2", title: "Data Analyst", url: "https://x.test/2", location: "Bengaluru", description: "Requirements: SQL and Power BI. 2+ years of experience." }),
  ];
  const ranked = rankListings(profile, jobs, undefined);
  assert.equal(ranked[0].title, "Data Analyst");
  assert.ok(ranked[0].match.score > ranked[1].match.score);
});

test("saved-job snapshots are re-validated and get stable ids", () => {
  assert.equal(sanitizeSavedJob({ id: "x" }), null);
  assert.equal(sanitizeSavedJob({ id: "adzuna:1", title: "Analyst", url: "javascript:alert(1)" }), null);
  const job = sanitizeSavedJob({ id: "adzuna:123", title: "Data Analyst", url: "https://www.adzuna.in/land/ad/123", sourceLabel: "Adzuna", workMode: "moon", salaryCurrency: "<x>", salaryMin: 500000, extra: "ignored" });
  assert.equal(job.id, "adzuna:123");
  assert.equal(job.workMode, null);
  assert.equal(job.salaryCurrency, "INR");
  assert.equal(job.extra, undefined);
  assert.match(savedJobId(job.id), /^[a-f0-9]{40}$/);
  assert.equal(savedJobId(job.id), savedJobId("adzuna:123"));
});

test("unavailable platforms are listed with a reason and compliant alternatives", () => {
  const ids = UNAVAILABLE_SOURCES.map((source) => source.id);
  for (const id of ["linkedin", "naukri", "indeed", "apna", "wellfound", "foundit", "internshala"]) assert.ok(ids.includes(id));
  for (const source of UNAVAILABLE_SOURCES) {
    assert.ok(source.reason.length > 20);
    assert.ok(source.alternatives.length);
  }
});
