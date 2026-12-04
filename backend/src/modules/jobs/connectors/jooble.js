/**
 * Jooble REST API (https://jooble.org/api/about). Requires a free partner key
 * (JOOBLE_API_KEY). JOOBLE_API_HOST can point at a country site if Jooble
 * issues the key for one; it defaults to jooble.org. Verify current terms
 * (attribution, call limits) before enabling.
 */
import { searchLocationsFor } from "../../../../../shared/jobs/locations.js";
import { makeListing, safeUrl } from "../listing.js";
import { createCache, fetchJson, fulfilledOrThrow, settleAll, ConnectorError } from "./http.js";

const cache = createCache({ ttlMs: 30 * 60 * 1000, maxEntries: 200 });

export function normalizeJoobleJobs(payload) {
  if (!Array.isArray(payload?.jobs)) throw new ConnectorError("Jooble returned an unexpected response.");
  return payload.jobs.map((job) => {
    const url = safeUrl(job.link, /(^|\.)jooble\.org$/i);
    if (!url) return null;
    return makeListing({
      source: "jooble",
      sourceLabel: "Jooble",
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      url,
      description: job.snippet,
      date: job.updated,
      employmentType: job.type || "",
      salaryText: job.salary,
      tags: job.source ? [`via ${job.source}`] : [],
    });
  }).filter(Boolean);
}

export const joobleConnector = {
  id: "jooble",
  label: "Jooble",
  kind: "aggregator",
  homepage: "https://jooble.org/",
  description: "Job-search API aggregating listings from many Indian and international job sites.",
  attribution: "Jobs by Jooble",
  isConfigured: (env) => Boolean(env.JOOBLE_API_KEY),

  async search({ titles, locations }, { env, fetchImpl = fetch, refresh = false }) {
    const host = /^[a-z0-9.-]*jooble\.org$/i.test(env.JOOBLE_API_HOST || "") ? env.JOOBLE_API_HOST : "jooble.org";
    const wheres = searchLocationsFor(locations, 2).map((where) => where || "India");
    const tasks = titles.slice(0, 3).flatMap((keywords) => wheres.map((location) => () => cache.get(`${keywords}|${location}`.toLowerCase(), async () => {
      const payload = await fetchJson(`https://${host}/api/${encodeURIComponent(env.JOOBLE_API_KEY)}`, { method: "POST", body: { keywords, location, page: "1" }, fetchImpl });
      return normalizeJoobleJobs(payload);
    }, { refresh })));
    const lists = fulfilledOrThrow(await settleAll(tasks, 3));
    return { jobs: lists.flat(), requests: tasks.length };
  },

  resetCache: () => cache.clear(),
};
