// Library, saved-search and export helpers for the Research Papers page. Pure functions, unit tested.
import { normalizeSearchParams } from "./research-search.js";

export const SAVED_RESEARCH_SEARCHES_KEY = "skillai-research-saved-searches";
export const RESEARCH_LIBRARY_KEY = "skillai-research-library";
export const RESEARCH_LIBRARY_LIMIT = 200;
export const SAVED_SEARCH_LIMIT = 50;
export const READING_STATUSES = ["To read", "Reading", "Done"];

export function isResearchLibraryItem(value) {
  return Boolean(value)
    && typeof value.id === "string"
    && typeof value.title === "string"
    && typeof value.year === "number"
    && Array.isArray(value.authors)
    && value.authors.every((author) => typeof author === "string")
    && typeof value.journal === "string"
    && typeof value.sourceUrl === "string"
    && typeof value.doi === "string"
    && typeof value.pdfUrl === "string"
    && READING_STATUSES.includes(value.status)
    && typeof value.notes === "string"
    && (value.type === undefined || typeof value.type === "string");
}

/** Parses the stored library; returns valid items plus how many were skipped. */
export function parseStoredLibrary(serialized) {
  if (!serialized) return { items: [], skipped: 0 };
  const stored = JSON.parse(serialized);
  if (!Array.isArray(stored)) return { items: [], skipped: 1 };
  const items = stored.filter(isResearchLibraryItem).map((item) => (
    // Older builds stored a placeholder instead of an empty source.
    item.journal === "Publication details unavailable" ? { ...item, journal: "" } : item
  ));
  return { items: items.slice(0, RESEARCH_LIBRARY_LIMIT), skipped: stored.length - items.length };
}

export function createLibraryItem(paper, savedAt = new Date().toISOString()) {
  return {
    id: paper.id,
    title: paper.title,
    type: paper.type || "article",
    year: paper.year || 0,
    authors: paper.authors || [],
    journal: paper.journal || "",
    doi: paper.doi || "",
    sourceUrl: paper.sourceUrl || paper.id,
    pdfUrl: paper.pdfUrl || "",
    status: "To read",
    notes: "",
    savedAt,
  };
}

export function filterLibrary(items, text, status) {
  const needle = String(text || "").trim().toLowerCase();
  return items.filter((item) => (
    (!status || item.status === status)
    && (!needle || [item.title, item.journal, item.notes, ...item.authors].some((value) => value.toLowerCase().includes(needle)))
  ));
}

/** Parses saved searches, upgrading ones saved by the old branch/course form. */
export function parseStoredSearches(serialized, currentYear) {
  if (!serialized) return { searches: [], skipped: 0 };
  const stored = JSON.parse(serialized);
  if (!Array.isArray(stored)) return { searches: [], skipped: 1 };
  const searches = stored
    .filter((value) => value && typeof value.id === "string" && typeof value.name === "string" && value.filters && typeof value.filters === "object")
    .map((value) => ({
      id: value.id,
      name: value.name.slice(0, 50),
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
      filters: normalizeSearchParams(value.filters, currentYear),
    }))
    .filter((value) => value.filters.keywords);
  return { searches: searches.slice(0, SAVED_SEARCH_LIMIT), skipped: stored.length - searches.length };
}

/** Quotes a CSV cell and neutralises spreadsheet formulas (=, +, -, @, tab, CR). */
export function toCsvCell(value) {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function createResultsCsv(papers) {
  const columns = ["Title", "Authors", "Year", "Source", "Citations", "DOI", "Source URL", "PDF URL"];
  const rows = papers.map((paper) => [
    paper.title,
    paper.authors.join("; "),
    paper.year || "",
    paper.journal,
    paper.citations,
    paper.doi,
    paper.sourceUrl,
    paper.pdfUrl,
  ]);
  return [columns, ...rows].map((row) => row.map(toCsvCell).join(",")).join("\r\n");
}

/** Triggers a browser download. The object URL is revoked after the click has been handled. */
export function downloadFile(parts, filename, type) {
  const blobUrl = URL.createObjectURL(new Blob(Array.isArray(parts) ? parts : [parts], { type }));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}
