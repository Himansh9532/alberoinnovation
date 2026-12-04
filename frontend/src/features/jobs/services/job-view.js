/**
 * Job Discovery view helpers: filter facets, filtering, sorting and labels.
 * Pure functions (tested in Node).
 */
import { normalizeLocation } from "../../../../../shared/jobs/locations.js";
import { formatPostedDate, formatSalary, parseJobDate } from "../../resume/services/job-filters.js";

export const SORTS = [
  ["match", "Highest match"],
  ["recent", "Recently posted"],
  ["salary-high", "Salary: highest first"],
  ["salary-low", "Salary: lowest first"],
  ["relevance", "Most relevant"],
];

export const DATE_WINDOWS = [
  ["", "Any time"],
  ["1", "Last 24 hours"],
  ["3", "Last 3 days"],
  ["7", "Last 7 days"],
  ["30", "Last 30 days"],
];

export const SALARY_FLOORS = [
  ["", "Any salary"],
  ["300000", "₹3 LPA+"],
  ["600000", "₹6 LPA+"],
  ["1000000", "₹10 LPA+"],
  ["1500000", "₹15 LPA+"],
  ["2500000", "₹25 LPA+"],
];

export const MATCH_FLOORS = [
  ["", "Any match"],
  ["40", "40%+"],
  ["60", "60%+"],
  ["80", "80%+"],
];

export const EXPERIENCE_FILTERS = [
  ["", "Any experience"],
  ["fits", "Fits my experience"],
  ["fresher", "Fresher / entry level"],
];

export const EMPLOYMENT_LABELS = { "full-time": "Full-time", "part-time": "Part-time", contract: "Contract", internship: "Internship" };
export const WORK_MODE_LABELS = { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" };

export const EMPTY_FILTERS = Object.freeze({
  text: "",
  location: "",
  company: "",
  industry: "",
  source: "",
  workMode: "",
  employmentType: "",
  experience: "",
  salaryMin: "",
  posted: "",
  minMatch: "",
});

function count(map, key) {
  if (key) map.set(key, (map.get(key) || 0) + 1);
}

function sortedFacet(map) {
  return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value, total]) => ({ value, total }));
}

/** Values present in the current results, for filter dropdowns. */
export function deriveFacets(jobs) {
  const locations = new Map();
  const companies = new Map();
  const industries = new Map();
  const sources = new Map();
  for (const job of jobs) {
    const place = normalizeLocation(job.location);
    for (const city of place.cities) count(locations, city);
    if (job.workMode === "remote" || (place.remote && !place.cities.length)) count(locations, "Remote");
    if (job.company && job.company !== "Company not listed") count(companies, job.company);
    count(industries, job.category);
    count(sources, job.sourceLabel);
  }
  return { locations: sortedFacet(locations), companies: sortedFacet(companies), industries: sortedFacet(industries), sources: sortedFacet(sources) };
}

function topSalary(job) {
  return job.salaryMax || job.salaryMin || null;
}

/** Apply the filter panel. Listings that don't state a value are excluded only when that filter is set. */
export function filterJobs(jobs, filters = EMPTY_FILTERS, now = Date.now()) {
  const text = String(filters.text || "").trim().toLowerCase();
  const minMatch = Number(filters.minMatch) || 0;
  const salaryFloor = Number(filters.salaryMin) || 0;
  const postedDays = Number(filters.posted) || 0;
  return jobs.filter((job) => {
    if (text && !`${job.title} ${job.company}`.toLowerCase().includes(text)) return false;
    if (filters.location) {
      const place = normalizeLocation(job.location);
      if (filters.location === "Remote" ? !(job.workMode === "remote" || (place.remote && !place.cities.length)) : !place.cities.includes(filters.location)) return false;
    }
    if (filters.company && job.company !== filters.company) return false;
    if (filters.industry && job.category !== filters.industry) return false;
    if (filters.source && job.sourceLabel !== filters.source && !(job.alsoOn || []).includes(filters.source)) return false;
    if (filters.workMode && job.workMode !== filters.workMode) return false;
    if (filters.employmentType && job.employmentType !== filters.employmentType) return false;
    if (filters.experience) {
      const { required, candidate, fresherFriendly } = job.match?.experience || {};
      if (filters.experience === "fresher" && !(required === 0 || fresherFriendly)) return false;
      if (filters.experience === "fits" && required !== null && required !== undefined && candidate !== null && candidate !== undefined && required > candidate) return false;
    }
    if (salaryFloor && !(topSalary(job) >= salaryFloor)) return false;
    if (postedDays) {
      const date = parseJobDate(job.date);
      if (!date || now - date.getTime() > postedDays * 86400000) return false;
    }
    if (minMatch && !((job.match?.score ?? 0) >= minMatch)) return false;
    return true;
  });
}

function criterion(job, id) {
  const value = job.match?.criteria?.find((item) => item.id === id)?.value;
  return value === null || value === undefined ? 0.5 : value;
}

function dateValue(job) {
  return parseJobDate(job.date)?.getTime() || 0;
}

/** Sort a copy. Listings without the sorted value go last. */
export function sortJobs(jobs, sort = "match") {
  const list = [...jobs];
  const byMatch = (a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0);
  switch (sort) {
    case "recent":
      return list.sort((a, b) => dateValue(b) - dateValue(a) || byMatch(a, b));
    case "salary-high":
    case "salary-low": {
      const sign = sort === "salary-high" ? -1 : 1;
      return list.sort((a, b) => {
        const left = topSalary(a);
        const right = topSalary(b);
        if (left === null && right === null) return byMatch(a, b);
        if (left === null) return 1;
        if (right === null) return -1;
        return sign * (left - right) || byMatch(a, b);
      });
    }
    case "relevance":
      return list.sort((a, b) => (criterion(b, "title") * 0.6 + criterion(b, "skills") * 0.4) - (criterion(a, "title") * 0.6 + criterion(a, "skills") * 0.4) || byMatch(a, b));
    default:
      return list.sort((a, b) => byMatch(a, b) || dateValue(b) - dateValue(a));
  }
}

/** Salary as the source states it, or "" (never estimated by us). */
export function salaryLabel(job) {
  return formatSalary(job) || job.salaryText || "";
}

export function postedLabel(job, now) {
  return formatPostedDate(job.date, now ? new Date(now) : undefined);
}

export function deadlineLabel(job) {
  const date = parseJobDate(job.deadline);
  return date ? `Apply by ${date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : "";
}

export function experienceLabel(job) {
  const required = job.match?.experience?.required;
  if (required === 0) return "Freshers / entry level";
  if (required) return `${required}+ years`;
  return "";
}

export function companyInitials(company) {
  const words = String(company || "").replace(/\b(pvt|private|ltd|limited|inc|llp)\b\.?/gi, "").split(/\s+/).filter(Boolean);
  return (words.length > 1 ? `${words[0][0]}${words[1][0]}` : (words[0] || "?").slice(0, 2)).toUpperCase();
}

export function lpaFromRupees(value) {
  return value ? Math.round((value / 100000) * 10) / 10 : "";
}

export function rupeesFromLpa(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number * 100000) : null;
}

export function relativeTime(ms, now = Date.now()) {
  if (!ms) return "Never";
  const minutes = Math.round((now - ms) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
