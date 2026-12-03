import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAdzunaUrl,
  fixMojibake,
  handleGetIndiaJobsRequest,
  jobCacheKey,
  normalizeAdzunaResults,
  normalizeJobDate,
  parseJobQuery,
  searchIndiaJobs,
} from "./jobs-api.js";

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = body; },
  };
}

test("jobs endpoint rejects other methods and unauthenticated requests", async () => {
  const post = createResponse();
  await handleGetIndiaJobsRequest({ method: "POST", headers: {} }, post);
  assert.equal(post.statusCode, 405);
  const anonymous = createResponse();
  await handleGetIndiaJobsRequest({ method: "GET", headers: {}, url: "/api/jobs/india" }, anonymous);
  assert.equal(anonymous.statusCode, 401);
  assert.doesNotMatch(JSON.parse(anonymous.body).error, /firebase|\.env/i);
});

test("query parsing validates role, city and page", () => {
  assert.deepEqual(parseJobQuery({ url: "/api/jobs/india?what=data%20analyst&where=Pune&page=2&fresher=1" }).query, { what: "data analyst", where: "Pune", page: 2, fresher: true });
  assert.deepEqual(parseJobQuery({ url: "/api/jobs/india" }).query, { what: "", where: "", page: 1, fresher: false });
  assert.ok(parseJobQuery({ url: "/api/jobs/india?page=99" }).error);
  assert.ok(parseJobQuery({ url: `/api/jobs/india?what=${"a".repeat(101)}` }).error);
  assert.equal(parseJobQuery({ url: "/x", query: { what: "React developer" } }).query.what, "React developer");
});

test("Adzuna URL passes what, where, page and excludes senior titles for freshers", () => {
  const url = buildAdzunaUrl({ appId: "id", appKey: "key", what: "python developer", where: "Bengaluru", page: 3, fresher: true });
  assert.match(url.pathname, /\/jobs\/in\/search\/3$/);
  assert.equal(url.searchParams.get("what"), "python developer");
  assert.equal(url.searchParams.get("where"), "Bengaluru");
  assert.match(url.searchParams.get("what_exclude"), /senior/);
  assert.notEqual(jobCacheKey({ what: "a", where: "", page: 1, fresher: false }), jobCacheKey({ what: "a", where: "", page: 2, fresher: false }));
});

test("dates: unix seconds are not read as milliseconds and junk dates are dropped", () => {
  const now = Date.UTC(2026, 11, 1);
  assert.equal(normalizeJobDate(1764547200, now), "2025-12-01T00:00:00.000Z");
  assert.equal(normalizeJobDate("2026-11-20T10:00:00Z", now), "2026-11-20T10:00:00.000Z");
  assert.equal(normalizeJobDate(0, now), "");
  assert.equal(normalizeJobDate("not a date", now), "");
});

test("mojibake and HTML entities are repaired in listings", () => {
  assert.equal(fixMojibake("Itâ€™s a great role â€“ apply"), "It’s a great role – apply");
  assert.equal(fixMojibake("Café in Pune"), "Café in Pune");
  const [job] = normalizeAdzunaResults([{
    id: 7,
    title: "<strong>Data Analyst</strong> â€“ Fresher",
    redirect_url: "https://www.adzuna.in/land/ad/7",
    company: { display_name: "Acme &amp; Co" },
    location: { display_name: "Pune, Maharashtra" },
    description: "Work with SQL &amp; Excel. Weâ€™re hiring freshers.",
    created: "2026-11-20T10:00:00Z",
    salary_min: 300000,
  }], Date.UTC(2026, 11, 1));
  assert.equal(job.title, "Data Analyst – Fresher");
  assert.equal(job.company, "Acme & Co");
  assert.equal(job.description, "Work with SQL & Excel. We’re hiring freshers.");
  assert.equal(job.salaryMin, 300000);
  assert.deepEqual(normalizeAdzunaResults([{ title: "x", redirect_url: "https://evil.example.com" }]), []);
});

test("search results are cached per what/where/page", async () => {
  let calls = 0;
  const fetchImpl = async (url) => {
    calls += 1;
    return { ok: true, json: async () => ({ count: 95, results: [{ id: calls, title: `Job ${url.searchParams.get("what")}`, redirect_url: `https://www.adzuna.in/land/ad/${calls}` }] }) };
  };
  const query = { what: "cache-test", where: "Delhi", page: 1, fresher: false };
  const first = await searchIndiaJobs(query, { appId: "a", appKey: "b", fetchImpl });
  const second = await searchIndiaJobs(query, { appId: "a", appKey: "b", fetchImpl });
  await searchIndiaJobs({ ...query, page: 2 }, { appId: "a", appKey: "b", fetchImpl });
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(first.hasMore, true);
  assert.equal(calls, 2);
  await assert.rejects(searchIndiaJobs({ ...query, what: "down" }, { appId: "a", appKey: "b", fetchImpl: async () => ({ ok: false, status: 500 }) }), { code: "JOBS_UPSTREAM_FAILED" });
});
