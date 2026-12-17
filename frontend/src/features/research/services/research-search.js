// OpenAlex search helpers for the Research Papers page. Pure functions, unit tested.

export const OPENALEX_WORKS_URL = "https://api.openalex.org/works";
export const RESULTS_PER_PAGE = 25;
export const MIN_SEARCH_YEAR = 1950;
const MAX_RESULT_WINDOW = 10000;
const REMOVED_ZENODO_DOIS = new Set(["10.5281/zenodo.7414343"]);

/** OpenAlex top-level fields (ids verified against https://api.openalex.org/fields). */
export const OPENALEX_FIELDS = [
  { id: "17", label: "Computer Science" },
  { id: "22", label: "Engineering" },
  { id: "26", label: "Mathematics" },
  { id: "31", label: "Physics and Astronomy" },
  { id: "16", label: "Chemistry" },
  { id: "15", label: "Chemical Engineering" },
  { id: "25", label: "Materials Science" },
  { id: "21", label: "Energy" },
  { id: "23", label: "Environmental Science" },
  { id: "19", label: "Earth and Planetary Sciences" },
  { id: "11", label: "Agricultural and Biological Sciences" },
  { id: "13", label: "Biochemistry, Genetics and Molecular Biology" },
  { id: "24", label: "Immunology and Microbiology" },
  { id: "27", label: "Medicine" },
  { id: "28", label: "Neuroscience" },
  { id: "29", label: "Nursing" },
  { id: "30", label: "Pharmacology, Toxicology and Pharmaceutics" },
  { id: "35", label: "Dentistry" },
  { id: "36", label: "Health Professions" },
  { id: "34", label: "Veterinary" },
  { id: "32", label: "Psychology" },
  { id: "14", label: "Business, Management and Accounting" },
  { id: "20", label: "Economics, Econometrics and Finance" },
  { id: "18", label: "Decision Sciences" },
  { id: "33", label: "Social Sciences" },
  { id: "12", label: "Arts and Humanities" },
];

export const WORK_TYPES = [
  { value: "article", label: "Journal article" },
  { value: "review", label: "Review" },
  { value: "preprint", label: "Preprint" },
  { value: "book-chapter", label: "Book chapter" },
  { value: "book", label: "Book" },
  { value: "dissertation", label: "Dissertation" },
  { value: "dataset", label: "Dataset" },
];

export const SORT_OPTIONS = [
  { value: "relevance_score:desc", label: "Most relevant" },
  { value: "cited_by_count:desc", label: "Most cited" },
  { value: "publication_date:desc", label: "Newest first" },
  { value: "publication_date:asc", label: "Oldest first" },
];

export function getYearOptions(currentYear) {
  return Array.from({ length: currentYear - MIN_SEARCH_YEAR + 1 }, (_, index) => String(currentYear - index));
}

export function createDefaultSearch(currentYear) {
  return {
    keywords: "",
    fieldId: "",
    fromYear: String(Math.max(MIN_SEARCH_YEAR, currentYear - 4)),
    toYear: String(currentYear),
    workType: "article",
    sort: "relevance_score:desc",
    openAccessOnly: false,
  };
}

/** Keywords go into an OpenAlex filter value, where commas and pipes are syntax. */
export function sanitizeKeywords(value) {
  return String(value ?? "").replace(/[,|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

function clampYear(value, fallback, currentYear) {
  const year = Number(value);
  if (!Number.isInteger(year)) return fallback;
  return String(Math.min(currentYear, Math.max(MIN_SEARCH_YEAR, year)));
}

/**
 * Normalises search parameters from the form, the URL or a saved search (including searches
 * saved by the old branch/course/domain form, whose subject area becomes the keywords).
 */
export function normalizeSearchParams(raw, currentYear) {
  const defaults = createDefaultSearch(currentYear);
  const source = raw && typeof raw === "object" ? raw : {};
  const legacyKeywords = [source.keywords, !source.keywords && source.domain].find((value) => typeof value === "string" && value.trim());
  const fromYear = clampYear(source.fromYear, defaults.fromYear, currentYear);
  const toYear = clampYear(source.toYear, defaults.toYear, currentYear);
  return {
    keywords: sanitizeKeywords(legacyKeywords || ""),
    fieldId: OPENALEX_FIELDS.some((field) => field.id === source.fieldId) ? source.fieldId : "",
    fromYear: Number(fromYear) > Number(toYear) ? toYear : fromYear,
    toYear,
    workType: WORK_TYPES.some((type) => type.value === source.workType) ? source.workType : defaults.workType,
    sort: SORT_OPTIONS.some((option) => option.value === source.sort) ? source.sort : defaults.sort,
    openAccessOnly: source.openAccessOnly === true,
  };
}

export function buildOpenAlexWorksUrl(params, page = 1) {
  const keywords = sanitizeKeywords(params.keywords);
  const filters = [
    keywords ? `title_and_abstract.search:${keywords}` : "",
    params.fieldId ? `primary_topic.field.id:${params.fieldId}` : "",
    `from_publication_date:${params.fromYear}-01-01`,
    `to_publication_date:${params.toYear}-12-31`,
    `type:${params.workType}`,
    params.openAccessOnly ? "is_oa:true" : "",
  ].filter(Boolean);
  const query = new URLSearchParams({
    filter: filters.join(","),
    "per-page": String(RESULTS_PER_PAGE),
    page: String(page),
    sort: params.sort,
    select: "id,doi,title,type,publication_year,authorships,primary_location,best_oa_location,open_access,is_retracted,cited_by_count,abstract_inverted_index",
  });
  return `${OPENALEX_WORKS_URL}?${query}`;
}

export function canLoadMore(loadedPages, total) {
  return loadedPages * RESULTS_PER_PAGE < Math.min(total, MAX_RESULT_WINDOW);
}

export function getOpenAlexAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== "object") return "";
  const words = [];
  Object.entries(invertedIndex).forEach(([word, positions]) => {
    (Array.isArray(positions) ? positions : []).forEach((position) => {
      words[position] = word;
    });
  });
  return words.filter(Boolean).join(" ").replace(/\s+([.,;:!?])/g, "$1");
}

function normalizeLinkForComparison(value) {
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
  } catch {
    return "";
  }
}

export function isRemovedRepositoryRecord(paper) {
  const normalizedDoi = String(paper?.doi || "").replace(/^https?:\/\/doi\.org\//i, "").toLowerCase();
  return REMOVED_ZENODO_DOIS.has(normalizedDoi);
}

export function getScholarSearchUrl(title) {
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(`"${title || ""}"`)}`;
}

export function getDirectPdfUrl(location) {
  const pdfUrl = location?.pdf_url;
  if (typeof pdfUrl !== "string" || !/^https?:\/\//i.test(pdfUrl)) return "";
  if (normalizeLinkForComparison(pdfUrl) === normalizeLinkForComparison(location?.landing_page_url)) return "";
  return pdfUrl;
}

export function mapOpenAlexWork(work) {
  const removed = isRemovedRepositoryRecord(work);
  return {
    id: work.id,
    title: work.title || "Untitled research work",
    type: typeof work.type === "string" ? work.type : "article",
    year: Number.isInteger(work.publication_year) ? work.publication_year : 0,
    authors: (work.authorships || []).map((entry) => entry.author?.display_name).filter(Boolean),
    journal: work.primary_location?.source?.display_name || work.best_oa_location?.source?.display_name || "",
    doi: work.doi || "",
    sourceUrl: work.best_oa_location?.landing_page_url || work.primary_location?.landing_page_url || work.doi || work.id,
    pdfUrl: removed ? "" : getDirectPdfUrl(work.best_oa_location) || getDirectPdfUrl(work.primary_location),
    sourceUnavailable: removed,
    isOpenAccess: Boolean(work.open_access?.is_oa),
    citations: Number.isFinite(work.cited_by_count) ? work.cited_by_count : 0,
    abstract: getOpenAlexAbstract(work.abstract_inverted_index),
  };
}

/** Maps an OpenAlex response; retracted works are dropped and counted. */
export function parseOpenAlexResponse(data) {
  if (!data || !Array.isArray(data.results)) throw new Error("unexpected response");
  const available = data.results.filter((work) => work && work.is_retracted !== true);
  return {
    papers: available.map(mapOpenAlexWork),
    excluded: data.results.length - available.length,
    total: Number.isFinite(data.meta?.count) ? data.meta.count : available.length,
  };
}

export function getSearchErrorMessage(status) {
  if (status === 429) return "The research database is busy right now. Please wait a minute and try again.";
  if (status >= 500 || status === 0) return "We couldn't reach the research database (OpenAlex) right now. Please try again in a few minutes.";
  return "This search couldn't be run. Try simpler keywords or fewer special characters.";
}

export function describeSearch(params) {
  const field = OPENALEX_FIELDS.find((item) => item.id === params.fieldId)?.label;
  const type = WORK_TYPES.find((item) => item.value === params.workType)?.label;
  const sort = SORT_OPTIONS.find((item) => item.value === params.sort)?.label;
  return [
    field || "All subject areas",
    `${params.fromYear} to ${params.toYear}`,
    type,
    params.openAccessOnly ? "Open access only" : "",
    sort,
  ].filter(Boolean).join(", ");
}

export function getWorkTypeLabel(type) {
  return WORK_TYPES.find((item) => item.value === type)?.label || "Research work";
}
