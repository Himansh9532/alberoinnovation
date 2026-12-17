/**
 * Fan a discovery query out to the enabled, configured connectors in parallel,
 * then merge, de-duplicate and record each source's sync status.
 */
import { normalizeLocation } from "../../../../shared/jobs/locations.js";
import { cleanJobTitle } from "../../../../shared/ats/ats-engine.js";
import { LIVE_CONNECTORS } from "./connectors/catalog.js";
import { ConnectorError } from "./connectors/http.js";

const statusBySource = new Map();

/** In-process status for one source (the API also merges the Firestore copy written by other instances). */
export function sourceStatus(id) {
  return statusBySource.get(id) || null;
}

function recordStatus(id, patch, persist) {
  const next = { ...(statusBySource.get(id) || {}), ...patch };
  statusBySource.set(id, next);
  if (persist) persist(id, next).catch(() => {});
  return next;
}

function canonicalUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    if (!/adzuna|jooble/i.test(parsed.hostname)) parsed.search = "";
    return parsed.href.toLowerCase().replace(/\/$/, "");
  } catch {
    return String(url || "").toLowerCase();
  }
}

function fingerprint(job) {
  const company = job.company.toLowerCase().replace(/\b(pvt|private|ltd|limited|inc|llp|technologies|technology|solutions|india)\b|[^a-z0-9]/g, "");
  const place = normalizeLocation(job.location).cities[0] || job.location.toLowerCase().replace(/[^a-z]/g, "");
  // Keep seniority: "Senior Data Analyst" and "Data Analyst" at one company are usually separate openings.
  const title = cleanJobTitle(job.title).toLowerCase().replace(/\bsr\b\.?/g, "senior").replace(/[^a-z0-9+#]/g, "");
  return `${company}|${title}|${place}`;
}

/** Merge duplicates (same URL, or same company + title + city); keeps the richer listing and notes other sources. */
export function dedupeListings(jobs) {
  const byKey = new Map();
  const out = [];
  for (const job of jobs) {
    const keys = [`u:${canonicalUrl(job.url)}`, ...(job.company !== "Company not listed" ? [`f:${fingerprint(job)}`] : [])];
    const existing = keys.map((key) => byKey.get(key)).find(Boolean);
    if (existing) {
      if (job.sourceLabel !== existing.sourceLabel && !existing.alsoOn.includes(job.sourceLabel)) existing.alsoOn.push(job.sourceLabel);
      if (job.description.length > existing.description.length) Object.assign(existing, { ...job, alsoOn: existing.alsoOn, id: existing.id, source: existing.source, sourceLabel: existing.sourceLabel, url: existing.url });
      for (const key of keys) byKey.set(key, existing);
      continue;
    }
    const entry = { ...job, alsoOn: [] };
    for (const key of keys) byKey.set(key, entry);
    out.push(entry);
  }
  return out;
}

/**
 * @param {{ titles: string[], locations: string[] }} query
 * @param {{ enabled?: (id: string) => boolean, env?: object, fetchImpl?: typeof fetch, refresh?: boolean, persistStatus?: (id, status) => Promise<void>, connectors?: object[] }} options
 * @returns {Promise<{ jobs: object[], sources: { id, label, status, count, error, code }[] }>}
 */
/** Resolve with the search result, or reject with TIMEOUT after `budgetMs`. The search keeps running and fills its cache for the next request. */
function withinBudget(promise, budgetMs) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new ConnectorError("Still loading this source; its listings will be ready on your next search.", "TIMEOUT")), budgetMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function aggregateListings(query, { enabled = () => true, env = process.env, fetchImpl = fetch, refresh = false, persistStatus, connectors = LIVE_CONNECTORS, budgetMs = 20000 } = {}) {
  const sources = [];
  const runs = connectors.map(async (connector) => {
    if (!enabled(connector.id)) {
      sources.push({ id: connector.id, label: connector.label, status: "disabled", count: 0 });
      return [];
    }
    if (!connector.isConfigured(env)) {
      sources.push({ id: connector.id, label: connector.label, status: "not-configured", count: 0 });
      return [];
    }
    if (connector.appliesTo && !connector.appliesTo(query)) {
      sources.push({ id: connector.id, label: connector.label, status: "skipped", count: 0, error: "Not used for your current location preferences." });
      return [];
    }
    const startedAt = Date.now();
    try {
      // Connectors that can return partial results get a slightly shorter budget of their own.
      const search = connector.search(query, { env, fetchImpl, refresh, budgetMs: Math.max(1000, budgetMs - 3000) });
      search.catch(() => {}); // a late failure after the budget must not become an unhandled rejection
      const { jobs } = await withinBudget(search, budgetMs);
      recordStatus(connector.id, { lastAttemptAt: startedAt, lastSuccessAt: Date.now(), lastCount: jobs.length, lastError: "", lastErrorCode: "" }, persistStatus);
      sources.push({ id: connector.id, label: connector.label, status: "ok", count: jobs.length });
      return jobs;
    } catch (error) {
      const message = error?.message || "The source failed.";
      console.error(`Job source ${connector.id} failed: ${error?.code || "ERROR"} ${message}`);
      recordStatus(connector.id, { lastAttemptAt: startedAt, lastError: message, lastErrorCode: error?.code || "UPSTREAM_FAILED", lastErrorAt: Date.now() }, persistStatus);
      sources.push({ id: connector.id, label: connector.label, status: "error", count: 0, error: message, code: error?.code || "UPSTREAM_FAILED" });
      return [];
    }
  });
  const lists = await Promise.all(runs);
  const order = connectors.map((connector) => connector.id);
  sources.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return { jobs: dedupeListings(lists.flat()), sources };
}
