// Public entry point for research helpers; the logic lives in ./services (unit tested).
export {
  SAVED_RESEARCH_SEARCHES_KEY,
  RESEARCH_LIBRARY_KEY,
  RESEARCH_LIBRARY_LIMIT,
  isResearchLibraryItem,
} from "./services/research-library.js";
export {
  getOpenAlexAbstract,
  isRemovedRepositoryRecord,
  getScholarSearchUrl,
  getDirectPdfUrl,
} from "./services/research-search.js";
export { createCitationFile, escapeBibTeX, cleanCitationField } from "./services/citations.js";

/** Reads the signed-in session the app keeps in localStorage (used when no `user` prop is passed). */
export function readStoredSession() {
  try {
    const session = JSON.parse(window.localStorage.getItem("skillai-auth") || "null");
    return session && typeof session === "object" ? session : null;
  } catch {
    return null;
  }
}

/** Copies text to the clipboard; resolves false when the browser blocks it. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
