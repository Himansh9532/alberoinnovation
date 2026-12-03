/**
 * Find Jobs helpers: India city filter, fresher filter, dates, salary.
 * Pure functions (tested in Node).
 */
import { parseJobDescription } from "../../../../../shared/ats/ats-engine.js";

export const INDIAN_CITIES = [
  "Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai", "Gurugram", "Noida", "Kolkata",
  "Ahmedabad", "Jaipur", "Chandigarh", "Kochi", "Coimbatore", "Indore", "Lucknow", "Bhubaneswar", "Nagpur",
];

const CITY_ALIASES = {
  bengaluru: ["bengaluru", "bangalore"],
  mumbai: ["mumbai", "bombay", "navi mumbai", "thane"],
  delhi: ["delhi", "new delhi", "ncr"],
  gurugram: ["gurugram", "gurgaon"],
  noida: ["noida", "greater noida"],
  kolkata: ["kolkata", "calcutta"],
  chennai: ["chennai", "madras"],
  kochi: ["kochi", "cochin", "ernakulam"],
};

export function matchesCity(job, city) {
  if (!city) return true;
  if (city.toLowerCase() === "remote") return Boolean(job.remote);
  const location = String(job.location || "").toLowerCase();
  const aliases = CITY_ALIASES[city.toLowerCase()] || [city.toLowerCase()];
  return aliases.some((alias) => location.includes(alias));
}

const SENIOR_TITLE = /\b(senior|sr\.?|lead|manager|principal|architect|head|director|vp|vice president|staff engineer)\b/i;

/** True when the listing looks open to freshers / 0–1 year of experience. */
export function isFresherFriendly(job) {
  if (SENIOR_TITLE.test(job.title || "")) return false;
  const { minYears } = parseJobDescription(`${job.title || ""}\n${job.description || ""}`);
  return minYears === null || minYears <= 1;
}

/** Parse a feed date; unix seconds are converted (never read as milliseconds). */
export function parseJobDate(value) {
  if (value === null || value === undefined || value === "") return null;
  let time;
  if (typeof value === "number" || /^\d+$/.test(String(value))) {
    const number = Number(value);
    time = number < 1e12 ? number * 1000 : number;
  } else {
    time = Date.parse(String(value));
  }
  if (!Number.isFinite(time) || time < Date.UTC(2000, 0, 1)) return null;
  return new Date(time);
}

export function formatPostedDate(value, now = new Date()) {
  const date = parseJobDate(value);
  if (!date) return "";
  const days = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (days <= 0) return "Posted today";
  if (days === 1) return "Posted yesterday";
  if (days < 30) return `Posted ${days} days ago`;
  return `Posted ${date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;
}

export function formatSalary(job) {
  const toLpa = (value) => `${(value / 100000).toFixed(value % 100000 ? 1 : 0)}`;
  const { salaryMin, salaryMax } = job;
  if (!salaryMin && !salaryMax) return "";
  const range = salaryMin && salaryMax && salaryMin !== salaryMax ? `₹${toLpa(salaryMin)}–${toLpa(salaryMax)} LPA` : `₹${toLpa(salaryMin || salaryMax)} LPA`;
  return job.salaryPredicted ? `${range} (estimated by the job board)` : range;
}

/** Hard skills named in a listing that the resume also has. */
export function skillsInCommon(job, resumeSkillTerms) {
  if (!resumeSkillTerms?.length) return [];
  const have = new Set(resumeSkillTerms.map((term) => term.toLowerCase()));
  return parseJobDescription(`${job.title || ""}\n${job.description || ""}`).hardSkills
    .map((skill) => skill.term)
    .filter((term) => have.has(term.toLowerCase()));
}
