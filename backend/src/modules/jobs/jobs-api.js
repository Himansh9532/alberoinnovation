import { verifyFirebaseRequest } from "../billing/billing-api.js";
import { handleCors } from "../../middleware/cors.js";
import { setBoundedMapEntry } from "../../middleware/bounded-map.js";

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_QUERY_LENGTH = 100;
const MAX_PAGE = 10;
const RESULTS_PER_PAGE = 30;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_REQUESTS = 10;
const SENIOR_TITLE_WORDS = "senior sr lead manager principal architect head director vp";
const responseCache = new Map();
const requestCounts = new Map();

function sendJson(response, statusCode, payload) {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(payload));
}

function queryParams(request) {
  const params = new URL(request.url || "/", "http://localhost").searchParams;
  const fromQuery = request.query && typeof request.query === "object" ? request.query : {};
  return (key) => {
    const value = typeof fromQuery[key] === "string" ? fromQuery[key] : params.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
}

/**
 * Validate the search query. Returns { query } or { error }.
 * what = role / skills, where = Indian city, page = 1..10, fresher = 0/1.
 */
export function parseJobQuery(request) {
  const get = queryParams(request);
  const what = get("what").replace(/\s+/g, " ");
  const where = get("where").replace(/\s+/g, " ");
  const pageText = get("page") || "1";
  if ([what, where].some((value) => value.length > MAX_QUERY_LENGTH || /[\r\n\0<>]/.test(value))) {
    return { error: "Keep the role and location to 100 characters or fewer." };
  }
  const page = Number(pageText);
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) return { error: `Choose a results page between 1 and ${MAX_PAGE}.` };
  return { query: { what, where, page, fresher: ["1", "true", "yes"].includes(get("fresher").toLowerCase()) } };
}

export function jobCacheKey({ what, where, page, fresher }) {
  return [what.toLowerCase(), where.toLowerCase(), page, fresher ? 1 : 0].join("|");
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", "#39": "'", hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•" };

export function decodeEntities(value) {
  return String(value || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z#0-9]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

// Windows-1252 characters in 0x80–0x9F, reversed, to undo UTF-8 read as cp1252.
const CP1252 = { "€": 0x80, "‚": 0x82, "ƒ": 0x83, "„": 0x84, "…": 0x85, "†": 0x86, "‡": 0x87, "ˆ": 0x88, "‰": 0x89, "Š": 0x8a, "‹": 0x8b, "Œ": 0x8c, "Ž": 0x8e, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "˜": 0x98, "™": 0x99, "š": 0x9a, "›": 0x9b, "œ": 0x9c, "ž": 0x9e, "Ÿ": 0x9f };

/** Repair mojibake such as "Itâ€™s" → "It’s" (UTF-8 bytes decoded as Windows-1252/Latin-1). */
export function fixMojibake(value) {
  const text = String(value || "");
  if (!/[ÂÃâ][\u0080-¿€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/.test(text)) return text;
  const bytes = [];
  for (const character of text) {
    const code = character.codePointAt(0);
    if (code < 0x100) bytes.push(code);
    else if (CP1252[character] !== undefined) bytes.push(CP1252[character]);
    else return text;
  }
  const decoded = new TextDecoder("utf-8", { fatal: false }).decode(Uint8Array.from(bytes));
  return decoded.includes("�") ? text : decoded;
}

function cleanText(value) {
  return fixMojibake(decodeEntities(String(value || "").replace(/<[^>]*>/g, " "))).replace(/\s+/g, " ").trim();
}

/** ISO date string, or "" when missing/implausible (unix seconds are converted, not read as ms). */
export function normalizeJobDate(value, now = Date.now()) {
  if (value === null || value === undefined || value === "") return "";
  let time;
  if (typeof value === "number" || /^\d+$/.test(String(value))) {
    const number = Number(value);
    time = number < 1e12 ? number * 1000 : number;
  } else {
    time = Date.parse(String(value));
  }
  if (!Number.isFinite(time) || time < Date.UTC(2000, 0, 1) || time > now + 7 * 24 * 60 * 60 * 1000) return "";
  return new Date(time).toISOString();
}

function normalizeListingUrl(value) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    if (!/(^|\.)adzuna\.(?:in|co\.in|com)$/i.test(url.hostname)) return "";
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    url.protocol = "https:";
    return url.href;
  } catch {
    return "";
  }
}

export function normalizeAdzunaResults(results, now = Date.now()) {
  if (!Array.isArray(results)) throw new Error("Adzuna returned an unexpected job-search response.");
  return results.flatMap((job) => {
    const url = normalizeListingUrl(job?.redirect_url);
    if (!url || !job.title) return [];
    const location = cleanText(job.location?.display_name
      || (Array.isArray(job.location?.area) ? job.location.area.join(", ") : "")
      || "India");
    const description = cleanText(job.description);
    const title = cleanText(job.title);
    const details = `${title} ${location} ${description}`;
    const salaryMin = Number(job.salary_min);
    const salaryMax = Number(job.salary_max);
    return [{
      id: `Adzuna:${job.id || url}`,
      title,
      company: cleanText(job.company?.display_name) || "Company not listed",
      location,
      url,
      source: "Adzuna",
      tags: [job.category?.label, job.contract_type, job.contract_time].filter(Boolean).map(cleanText),
      description: description.slice(0, 5000),
      date: normalizeJobDate(job.created, now),
      jobType: [job.contract_type, job.contract_time].filter(Boolean).join(", ").replace(/_/g, " "),
      remote: /\b(remote|work from home|wfh)\b/i.test(details),
      salaryMin: Number.isFinite(salaryMin) && salaryMin > 0 ? Math.round(salaryMin) : null,
      salaryMax: Number.isFinite(salaryMax) && salaryMax > 0 ? Math.round(salaryMax) : null,
      salaryPredicted: job.salary_is_predicted === "1" || job.salary_is_predicted === 1,
    }];
  });
}

export function buildAdzunaUrl({ appId, appKey, what, where, page, fresher }) {
  const endpoint = new URL(`https://api.adzuna.com/v1/api/jobs/in/search/${page}`);
  const params = {
    app_id: appId,
    app_key: appKey,
    results_per_page: String(RESULTS_PER_PAGE),
    sort_by: what ? "relevance" : "date",
    "content-type": "application/json",
    max_days_old: "60",
  };
  if (what) params.what = what;
  if (where) params.where = where;
  if (fresher) params.what_exclude = SENIOR_TITLE_WORDS;
  endpoint.search = new URLSearchParams(params).toString();
  return endpoint;
}

function readCachedResults(key) {
  const cached = responseCache.get(key);
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt >= CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return cached;
}

/** Search Adzuna India. Cached per (what, where, page, fresher). Throws { statusCode, code, message } on failure. */
export async function searchIndiaJobs(query, { appId, appKey, fetchImpl = fetch, refresh = false } = {}) {
  const cacheKey = jobCacheKey(query);
  const cached = refresh ? null : readCachedResults(cacheKey);
  if (cached) return { ...cached, cached: true };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    let upstream;
    try {
      upstream = await fetchImpl(buildAdzunaUrl({ appId, appKey, ...query }), { signal: controller.signal, headers: { Accept: "application/json" } });
    } catch (error) {
      const timedOut = error?.name === "AbortError";
      console.error(`Adzuna India job request failed: ${timedOut ? "upstream timeout" : "upstream error"}.`);
      throw Object.assign(new Error(timedOut ? "The job feed took too long to respond. Please try again." : "Live listings could not be loaded right now. Please try again later."), { statusCode: 502, code: "JOBS_UPSTREAM_FAILED" });
    }
    if (!upstream.ok) {
      console.error(`Adzuna India job request returned HTTP ${upstream.status}.`);
      throw Object.assign(new Error("Live listings could not be loaded right now. Please try again later."), { statusCode: 502, code: "JOBS_UPSTREAM_FAILED" });
    }
    let payload;
    try {
      payload = await upstream.json();
    } catch {
      throw Object.assign(new Error("The job feed returned an unreadable response. Please try again."), { statusCode: 502, code: "JOBS_UPSTREAM_FAILED" });
    }
    const jobs = normalizeAdzunaResults(payload?.results);
    const total = Number(payload?.count) || 0;
    const result = { jobs, total, page: query.page, hasMore: query.page < MAX_PAGE && query.page * RESULTS_PER_PAGE < total, fetchedAt: Date.now() };
    setBoundedMapEntry(responseCache, cacheKey, result, 200);
    return { ...result, cached: false };
  } finally {
    clearTimeout(timeout);
  }
}

function isRateLimited(uid) {
  const now = Date.now();
  const current = requestCounts.get(uid);
  if (!current || now - current.startedAt >= RATE_LIMIT_WINDOW_MS) {
    setBoundedMapEntry(requestCounts, uid, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > RATE_LIMIT_REQUESTS;
}

export async function handleGetIndiaJobsRequest(request, response) {
  if (handleCors(request, response, ["GET", "OPTIONS"])) return;

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    sendJson(response, 405, { error: "Use GET to search India job listings." });
    return;
  }

  let user;
  try {
    user = await verifyFirebaseRequest(request);
  } catch (error) {
    sendJson(response, error.statusCode || 401, {
      error: "Sign in to search live job listings.",
      code: error.code || "AUTH_REQUIRED",
    });
    return;
  }

  if (isRateLimited(user.uid)) {
    sendJson(response, 429, { error: "Too many job searches. Please wait a minute and try again.", code: "RATE_LIMITED" });
    return;
  }

  const { query, error: queryError } = parseJobQuery(request);
  if (queryError) {
    sendJson(response, 400, { error: queryError, code: "INVALID_REQUEST" });
    return;
  }

  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) {
    console.error("Adzuna India search is not configured: set ADZUNA_APP_ID and ADZUNA_APP_KEY.");
    sendJson(response, 503, { error: "Live job listings are not available right now.", code: "ADZUNA_NOT_CONFIGURED" });
    return;
  }

  try {
    sendJson(response, 200, await searchIndiaJobs(query, { appId, appKey }));
  } catch (error) {
    sendJson(response, error.statusCode || 502, { error: error.message || "Live listings could not be loaded right now.", code: error.code || "JOBS_UPSTREAM_FAILED" });
  }
}
