/** Adzuna India — the existing integration (jobs-api.js), exposed as a discovery connector. */
import { searchLocationsFor } from "../../../../../shared/jobs/locations.js";
import { searchIndiaJobs } from "../jobs-api.js";
import { makeListing } from "../listing.js";
import { ConnectorError, fulfilledOrThrow, settleAll } from "./http.js";

export const adzunaConnector = {
  id: "adzuna",
  label: "Adzuna India",
  kind: "aggregator",
  homepage: "https://www.adzuna.in/",
  description: "Job-search API aggregating listings from Indian job boards and employer sites.",
  attribution: "Jobs by Adzuna",
  isConfigured: (env) => Boolean(env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY),

  async search({ titles, locations }, { env, fetchImpl = fetch, refresh = false }) {
    const wheres = searchLocationsFor(locations, 2);
    const tasks = titles.slice(0, 3).flatMap((what) => wheres.map((where) => async () => {
      try {
        return await searchIndiaJobs({ what, where, page: 1, fresher: false }, { appId: env.ADZUNA_APP_ID, appKey: env.ADZUNA_APP_KEY, fetchImpl, refresh });
      } catch (error) {
        throw new ConnectorError(error.message, error.statusCode === 502 ? "UPSTREAM_FAILED" : error.code || "UPSTREAM_FAILED");
      }
    }));
    const pages = fulfilledOrThrow(await settleAll(tasks, 3));
    const jobs = pages.flatMap((page) => page.jobs).map((job) => makeListing({
      source: "adzuna",
      sourceLabel: "Adzuna",
      id: job.id.replace(/^Adzuna:/, ""),
      title: job.title,
      company: job.company === "Company not listed" ? "" : job.company,
      location: job.location,
      country: "India",
      url: job.url,
      description: job.description,
      date: job.date,
      employmentType: job.jobType,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      salaryCurrency: "INR",
      salaryPredicted: job.salaryPredicted,
      category: job.tags?.[0] || "",
      tags: job.tags,
    })).filter(Boolean);
    return { jobs, requests: tasks.length };
  },
};
