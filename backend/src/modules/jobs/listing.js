/**
 * Common listing shape for every job source, plus the text/URL helpers the
 * connectors share. Every connector returns listings built by makeListing().
 */
import { normalizeEmploymentType } from "../../../../shared/jobs/match-engine.js";
import { detectStatedWorkMode, detectWorkMode } from "../../../../shared/jobs/locations.js";
import { decodeEntities, fixMojibake, normalizeJobDate } from "./jobs-api.js";

export const MAX_DESCRIPTION = 6000;

/** HTML or plain text → readable plain text, keeping paragraph/list line breaks (the JD parser reads lines). */
export function htmlToText(value) {
  let text = decodeEntities(String(value || ""));
  text = text
    .replace(/<\s*(br|\/p|\/li|\/h[1-6]|\/div|\/ul|\/ol|\/tr)\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n• ")
    .replace(/<[^>]*>/g, " ");
  text = fixMojibake(decodeEntities(text));
  return text.split("\n").map((line) => line.replace(/[ \t ]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function oneLine(value, max = 200) {
  return htmlToText(value).replace(/\s+/g, " ").trim().slice(0, max);
}

/** https URL string, or "" (optionally restricted to hostnames matching `hostPattern`). */
export function safeUrl(value, hostPattern) {
  if (typeof value !== "string" || !value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    if (hostPattern && !hostPattern.test(url.hostname)) return "";
    url.protocol = "https:";
    return url.href;
  } catch {
    return "";
  }
}

function positiveInt(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : null;
}

/**
 * Build a normalised listing. Returns null when required fields (title, url) are missing.
 * Fields a source doesn't provide stay empty; nothing is invented.
 */
export function makeListing({ source, sourceLabel, id, title, company, companyLogo, location, country, url, applyUrl, description, date, deadline, employmentType, workMode, salaryMin, salaryMax, salaryCurrency, salaryPredicted, salaryText, category, tags }) {
  const cleanTitle = oneLine(title, 200);
  const cleanUrl = safeUrl(url);
  if (!cleanTitle || !cleanUrl) return null;
  const text = htmlToText(description).slice(0, MAX_DESCRIPTION);
  const cleanLocation = oneLine(location, 160);
  const min = positiveInt(salaryMin);
  const max = positiveInt(salaryMax);
  return {
    id: `${source}:${String(id || cleanUrl).slice(0, 300)}`,
    source,
    sourceLabel,
    title: cleanTitle,
    company: oneLine(company, 160) || "Company not listed",
    companyLogo: safeUrl(companyLogo) || "",
    location: cleanLocation,
    // Set only by sources that search a single country; never inferred.
    country: oneLine(country, 40),
    url: cleanUrl,
    applyUrl: safeUrl(applyUrl) || "",
    description: text,
    date: normalizeJobDate(date),
    deadline: normalizeJobDate(deadline, Date.now() + 365 * 24 * 60 * 60 * 1000),
    employmentType: employmentType === undefined ? null : normalizeEmploymentType(employmentType),
    workMode: workMode || detectWorkMode(cleanTitle, cleanLocation) || detectStatedWorkMode(text),
    salaryMin: min && max && min > max ? max : min,
    salaryMax: min && max && min > max ? min : max,
    salaryCurrency: min || max ? (salaryCurrency || "INR") : "",
    salaryPredicted: Boolean(salaryPredicted),
    salaryText: oneLine(salaryText, 120),
    category: oneLine(category, 120),
    tags: (Array.isArray(tags) ? tags : []).map((tag) => oneLine(tag, 60)).filter(Boolean).slice(0, 8),
  };
}
