/** Job Discovery API calls (signed-in Firebase accounts only). */
import { apiJson } from "../../resume/services/ai-client.js";

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const getJobProfile = () => apiJson("/api/jobs/profile");
export const saveJobProfile = (profile) => apiJson("/api/jobs/profile", json("PUT", { profile }));
export const extractJobProfile = ({ resumeText, force = false } = {}) => apiJson("/api/jobs/profile", json("POST", { action: "extract", force, ...(resumeText ? { resumeText } : {}) }));
export const suggestRelatedTitles = (title) => apiJson("/api/jobs/profile", json("POST", { action: "related-titles", title }));
export const discoverJobs = ({ refresh = false } = {}) => apiJson("/api/jobs/discover", json("POST", { refresh }));
export const getJobSources = () => apiJson("/api/jobs/sources");
export const setJobSourceEnabled = (sourceId, enabled) => apiJson("/api/jobs/sources", json("PUT", { sourceId, enabled }));
export const getSavedJobs = () => apiJson("/api/jobs/saved");
export const removeSavedJob = (id) => apiJson(`/api/jobs/saved?id=${encodeURIComponent(id)}`, { method: "DELETE" });

/** Save or update a tracked job. Only the match summary is stored, not the full analysis. */
export function trackJob({ job, status, note, applicationMethod }) {
  const { match, ...listing } = job;
  const matchSnapshot = match ? { score: match.score, band: match.band, label: match.label, summary: match.summary, matchedSkills: match.matchedSkills, missingSkills: match.missingSkills } : undefined;
  return apiJson("/api/jobs/saved", json("PUT", { job: listing, status, ...(note !== undefined ? { note } : {}), ...(applicationMethod ? { applicationMethod } : {}), ...(matchSnapshot ? { match: matchSnapshot } : {}) }));
}
