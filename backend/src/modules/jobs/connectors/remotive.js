/**
 * Remotive public remote-jobs API (https://remotive.com/api/remote-jobs).
 * Remotive asks integrators to credit and link back to Remotive and to call
 * the API sparingly, so results are cached for 6 hours per search.
 */
import { makeListing, safeUrl } from "../listing.js";
import { createCache, fetchJson, fulfilledOrThrow, settleAll, ConnectorError } from "./http.js";

const cache = createCache({ ttlMs: 6 * 60 * 60 * 1000, maxEntries: 100 });

export function normalizeRemotiveJobs(payload) {
  if (!Array.isArray(payload?.jobs)) throw new ConnectorError("Remotive returned an unexpected response.");
  return payload.jobs.map((job) => {
    const url = safeUrl(job.url, /(^|\.)remotive\.com$/i);
    if (!url) return null;
    return makeListing({
      source: "remotive",
      sourceLabel: "Remotive",
      id: job.id,
      title: job.title,
      company: job.company_name,
      companyLogo: job.company_logo,
      location: `Remote — ${job.candidate_required_location || "location not stated"}`,
      url,
      description: job.description,
      date: job.publication_date,
      employmentType: job.job_type || "",
      workMode: "remote",
      salaryText: job.salary,
      category: job.category,
      tags: job.tags,
    });
  }).filter(Boolean);
}

export const remotiveConnector = {
  id: "remotive",
  label: "Remotive",
  kind: "remote",
  homepage: "https://remotive.com/",
  description: "Public API of remote-only jobs, many open worldwide. Used only when you accept remote work.",
  attribution: "Remote jobs from Remotive",
  isConfigured: () => true,
  appliesTo: ({ locations }) => (locations || []).some((id) => String(id).startsWith("remote:")),

  async search({ titles }, { fetchImpl = fetch, refresh = false }) {
    const tasks = titles.slice(0, 2).map((title) => () => cache.get(title.toLowerCase(), async () => {
      const url = new URL("https://remotive.com/api/remote-jobs");
      url.searchParams.set("search", title);
      url.searchParams.set("limit", "40");
      return normalizeRemotiveJobs(await fetchJson(url, { fetchImpl }));
    }, { refresh }));
    const lists = fulfilledOrThrow(await settleAll(tasks, 2));
    return { jobs: lists.flat(), requests: tasks.length };
  },

  resetCache: () => cache.clear(),
};
