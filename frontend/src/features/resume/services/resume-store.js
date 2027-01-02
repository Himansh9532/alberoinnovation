/**
 * Storage helpers for the resume workspace. Key names are kept from the
 * original app (skillai-*) so existing users keep their data.
 */
import { normalizeSectionOrder } from "./builder-sections.js";

export function storageKeys(userId) {
  const suffix = `:${encodeURIComponent(String(userId ?? "anonymous"))}`;
  return {
    profile: `skillai-resume-profile${suffix}`,
    resumeText: `skillai-resume-text${suffix}`,
    extraction: `skillai-resume-extraction${suffix}`,
    cloudConsent: `skillai-resume-cloud-consent${suffix}`,
    savedResumes: `skillai-saved-builder-resumes${suffix}`,
    target: `skillai-resume-target${suffix}`,
    tailorDraft: `skillai-resume-tailor-jd${suffix}`,
  };
}

export function readStoredJson(storage, key, fallback) {
  try {
    const value = storage?.getItem(key);
    if (!value) return fallback;
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function readStoredText(storage, key) {
  try {
    return storage?.getItem(key) || "";
  } catch {
    return "";
  }
}

/** @returns {boolean} false when the browser refused (quota, private mode). */
export function writeStored(storage, key, value) {
  try {
    if (value === undefined || value === null || value === "") storage.removeItem(key);
    else storage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Fired whenever the saved resume changes, so every open part of the app shows the same one. */
export const RESUME_CHANGED_EVENT = "skillai:resume-changed";

/** Saves `text` as the user's one resume in this browser. @returns {boolean} */
export function writeResume(storage, keys, text, meta = {}) {
  const ok = writeStored(storage, keys.resumeText, text) && writeStored(storage, keys.extraction, text ? normalizeExtractionMeta(meta) : "");
  globalThis.window?.dispatchEvent(new Event(RESUME_CHANGED_EVENT));
  return ok;
}

export function readResume(storage, keys) {
  return { text: readStoredText(storage, keys.resumeText), meta: normalizeExtractionMeta(readStoredJson(storage, keys.extraction, {})) };
}

/** The job description being prepared for ("Prepare for a Job"), shared with the mock interview. Lives in this tab. */
export const readJobDraft = (sessionStore, keys) => readStoredText(sessionStore, keys.tailorDraft);

/** Profile fields that belong to one device/session and are never copied into saved versions. */
const DEVICE_ONLY_FIELDS = ["photoDataUrl", "resumeText", "source"];

export function profileForSavedVersion(profile) {
  const copy = { ...(profile || {}) };
  for (const field of DEVICE_ONLY_FIELDS) delete copy[field];
  return copy;
}

/** Accepts the old and new saved-resume formats; silently drops malformed entries. */
export function parseSavedResumes(value) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item.id !== "string" || typeof item.name !== "string" || typeof item.resumeText !== "string") return [];
    if (!item.profile || typeof item.profile !== "object" || Array.isArray(item.profile)) return [];
    const labels = item.sectionLabelOverrides && typeof item.sectionLabelOverrides === "object" && !Array.isArray(item.sectionLabelOverrides) ? item.sectionLabelOverrides : {};
    const profile = profileForSavedVersion(item.profile);
    profile.builderSections = normalizeSectionOrder(profile.builderSections || item.sections);
    profile.sectionLabels = { ...labels, ...(profile.sectionLabels || {}) };
    return [{ id: item.id, name: item.name.slice(0, 80), createdAt: Number(item.createdAt) || Date.now(), resumeText: item.resumeText, profile }];
  });
}

/** Extraction facts for the ATS engine, accepting the older stored shape. */
export function normalizeExtractionMeta(stored) {
  const value = stored && typeof stored === "object" ? stored : {};
  return {
    kind: ["pdf", "docx", "doc", "text"].includes(value.kind) ? value.kind : value.pageCount ? "pdf" : "text",
    pages: Number(value.pages || value.pageCount) || null,
    multiColumn: Boolean(value.multiColumn),
    hasTables: Boolean(value.hasTables),
    hasImages: Boolean(value.hasImages),
    requiresOcr: Boolean(value.requiresOcr),
    warning: typeof value.warning === "string" ? value.warning : "",
    ...(typeof value.fileName === "string" && value.fileName ? { fileName: value.fileName.slice(0, 120) } : {}),
  };
}

const MAX_SAVED_VERSIONS = 20;

/**
 * Keeps `resumeText` as a named version in the Resume Builder without touching the current resume.
 * A version with the same name is replaced, so re-tailoring for a job doesn't pile up copies.
 * @returns {boolean} false when the browser refused to save
 */
export function saveResumeVersion(storage, keys, { id, name, resumeText, profile }) {
  const title = name.trim().slice(0, 80);
  const others = parseSavedResumes(readStoredJson(storage, keys.savedResumes, [])).filter((item) => item.name !== title);
  const version = { id, name: title, createdAt: Date.now(), resumeText, profile: profileForSavedVersion(profile) };
  return writeStored(storage, keys.savedResumes, [version, ...others].slice(0, MAX_SAVED_VERSIONS));
}
