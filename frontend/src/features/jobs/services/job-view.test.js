import assert from "node:assert/strict";
import test from "node:test";
import { companyInitials, deriveFacets, EMPTY_FILTERS, filterJobs, lpaFromRupees, rupeesFromLpa, salaryLabel, sortJobs } from "./job-view.js";

const NOW = Date.UTC(2026, 11, 4);
const day = 86400000;

function job(id, overrides = {}) {
  return {
    id,
    title: "Data Analyst",
    company: "Acme",
    location: "Bengaluru",
    sourceLabel: "Adzuna",
    alsoOn: [],
    category: "IT Jobs",
    workMode: null,
    employmentType: "full-time",
    date: new Date(NOW - day).toISOString(),
    salaryMin: null,
    salaryMax: null,
    match: { score: 70, experience: { required: null, candidate: 2, fresherFriendly: false }, criteria: [{ id: "title", value: 1 }, { id: "skills", value: 0.5 }] },
    ...overrides,
  };
}

const jobs = [
  job("a"),
  job("b", { title: "BI Analyst", company: "Beta", location: "Gurgaon, Haryana", salaryMax: 1200000, match: { score: 90, experience: { required: 3, candidate: 2 }, criteria: [{ id: "title", value: 0.85 }, { id: "skills", value: 0.9 }] } }),
  job("c", { location: "Remote — India", workMode: "remote", sourceLabel: "Remotive", salaryMin: 500000, date: new Date(NOW - 10 * day).toISOString(), match: { score: 40, experience: { required: 0, candidate: 2 }, criteria: [] } }),
  job("d", { company: "Company not listed", alsoOn: ["Remotive"], date: "", match: { score: 55, experience: { required: 1, candidate: 2 }, criteria: [] } }),
];

test("facets come from the results and normalise city names", () => {
  const facets = deriveFacets(jobs);
  assert.deepEqual(facets.locations.map((item) => item.value).sort(), ["Bengaluru", "Gurugram", "Remote"]);
  assert.ok(!facets.companies.some((item) => item.value === "Company not listed"));
  assert.deepEqual(facets.sources.map((item) => item.value), ["Adzuna", "Remotive"]);
});

test("filters exclude listings that don't state a filtered value", () => {
  const ids = (filters) => filterJobs(jobs, { ...EMPTY_FILTERS, ...filters }, NOW).map((item) => item.id);
  assert.deepEqual(ids({}), ["a", "b", "c", "d"]);
  assert.deepEqual(ids({ text: "bi analyst" }), ["b"]);
  assert.deepEqual(ids({ location: "Gurugram" }), ["b"]);
  assert.deepEqual(ids({ location: "Remote" }), ["c"]);
  assert.deepEqual(ids({ workMode: "remote" }), ["c"]);
  assert.deepEqual(ids({ source: "Remotive" }), ["c", "d"], "a listing also found on a source matches it");
  assert.deepEqual(ids({ salaryMin: "600000" }), ["b"]);
  assert.deepEqual(ids({ posted: "3" }), ["a", "b"]);
  assert.deepEqual(ids({ minMatch: "60" }), ["a", "b"]);
  assert.deepEqual(ids({ experience: "fits" }), ["a", "c", "d"]);
  assert.deepEqual(ids({ experience: "fresher" }), ["c"]);
});

test("sorting keeps listings without a value last", () => {
  assert.deepEqual(sortJobs(jobs, "match").map((item) => item.id), ["b", "a", "d", "c"]);
  assert.deepEqual(sortJobs(jobs, "recent").map((item) => item.id), ["b", "a", "c", "d"]);
  assert.deepEqual(sortJobs(jobs, "salary-high").map((item) => item.id), ["b", "c", "a", "d"]);
  assert.deepEqual(sortJobs(jobs, "salary-low").map((item) => item.id), ["c", "b", "a", "d"]);
  // relevance = 0.6 × title + 0.4 × skills (unknown = 0.5): b 0.87, a 0.80, then c/d 0.5 by match score.
  assert.deepEqual(sortJobs(jobs, "relevance").map((item) => item.id), ["b", "a", "d", "c"]);
  assert.equal(jobs[0].id, "a", "sorting does not mutate the input");
});

test("labels never invent values", () => {
  assert.equal(salaryLabel(job("x")), "");
  assert.equal(salaryLabel(job("x", { salaryText: "$80k–$100k" })), "$80k–$100k");
  assert.match(salaryLabel(job("x", { salaryMin: 600000, salaryMax: 900000 })), /6–9 LPA/);
  assert.equal(companyInitials("Acme Technologies Pvt Ltd"), "AT");
  assert.equal(companyInitials(""), "?");
  assert.equal(lpaFromRupees(650000), 6.5);
  assert.equal(rupeesFromLpa("6.5"), 650000);
  assert.equal(rupeesFromLpa(""), null);
});
