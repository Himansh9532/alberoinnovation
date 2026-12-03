import { apiJson } from "./ai-client.js";

/**
 * India job listings via the signed-in API (Adzuna India).
 * @returns {Promise<{ jobs: object[], total: number, page: number, hasMore: boolean, fetchedAt: number, cached: boolean }>}
 */
export async function searchIndiaJobs({ what = "", where = "", page = 1, fresher = false } = {}) {
  const params = new URLSearchParams();
  if (what.trim()) params.set("what", what.trim().slice(0, 100));
  if (where.trim() && where !== "Remote") params.set("where", where.trim().slice(0, 100));
  if (page > 1) params.set("page", String(page));
  if (fresher) params.set("fresher", "1");
  const query = params.toString();
  const payload = await apiJson(`/api/jobs/india${query ? `?${query}` : ""}`);
  if (!Array.isArray(payload.jobs)) throw Object.assign(new Error("Unexpected job feed response."), { code: "JOBS_UPSTREAM_FAILED" });
  return {
    jobs: payload.jobs.filter((job) => job && job.title && /^https:\/\//.test(job.url || "")),
    total: Number(payload.total) || 0,
    page: Number(payload.page) || page,
    hasMore: Boolean(payload.hasMore),
    fetchedAt: payload.fetchedAt || Date.now(),
    cached: payload.cached === true,
  };
}
