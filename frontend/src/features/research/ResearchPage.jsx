import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Download, LoaderCircle, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../../services/api-client.js";
import PaperCard from "./components/PaperCard.jsx";
import LibraryPanel from "./components/LibraryPanel.jsx";
import { readStoredSession } from "./research-utils.js";
import { getAiAccess, readJsonSafely } from "./services/research-ai.js";
import {
  createLibraryItem,
  createResultsCsv,
  downloadFile,
  parseStoredLibrary,
  parseStoredSearches,
  RESEARCH_LIBRARY_KEY,
  RESEARCH_LIBRARY_LIMIT,
  SAVED_RESEARCH_SEARCHES_KEY,
  SAVED_SEARCH_LIMIT,
} from "./services/research-library.js";
import {
  buildOpenAlexWorksUrl,
  canLoadMore,
  createDefaultSearch,
  describeSearch,
  getSearchErrorMessage,
  getYearOptions,
  normalizeSearchParams,
  OPENALEX_FIELDS,
  parseOpenAlexResponse,
  SORT_OPTIONS,
  WORK_TYPES,
} from "./services/research-search.js";
import "./research.css";

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = getYearOptions(CURRENT_YEAR);

function loadLibrary() {
  try {
    const { items, skipped } = parseStoredLibrary(window.localStorage.getItem(RESEARCH_LIBRARY_KEY));
    return { items, message: skipped ? "Some saved papers were skipped because their saved data is invalid." : "" };
  } catch {
    return { items: [], message: "Your library could not be loaded in this browser." };
  }
}

function loadSavedSearches() {
  try {
    const { searches, skipped } = parseStoredSearches(window.localStorage.getItem(SAVED_RESEARCH_SEARCHES_KEY), CURRENT_YEAR);
    return { searches, message: skipped ? "Some saved searches were skipped because their saved data is invalid." : "" };
  } catch {
    return { searches: [], message: "Saved searches could not be loaded in this browser." };
  }
}

async function fetchWorks(params, page, signal) {
  let response;
  try {
    response = await fetch(buildOpenAlexWorksUrl(params, page), { signal, headers: { Accept: "application/json" } });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error(getSearchErrorMessage(0));
  }
  if (!response.ok) throw new Error(getSearchErrorMessage(response.status));
  try {
    return parseOpenAlexResponse(await response.json());
  } catch {
    throw new Error(getSearchErrorMessage(502));
  }
}

export default function ResearchPage({ user: userProp }) {
  const user = useMemo(() => userProp || readStoredSession(), [userProp]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState("search");
  const [form, setForm] = useState(() => ({ ...createDefaultSearch(CURRENT_YEAR), keywords: (searchParams.get("q") || "").slice(0, 200) }));
  const [results, setResults] = useState(null);
  const [pdfOnly, setPdfOnly] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const searchController = useRef(null);

  const [initialLibrary] = useState(loadLibrary);
  const [library, setLibrary] = useState(initialLibrary.items);
  const [libraryMessage, setLibraryMessage] = useState(initialLibrary.message);
  const libraryRef = useRef(initialLibrary.items);

  const [initialSearches] = useState(loadSavedSearches);
  const [savedSearches, setSavedSearches] = useState(initialSearches.searches);
  const [savedSearchMessage, setSavedSearchMessage] = useState(initialSearches.message);
  const [savedSearchName, setSavedSearchName] = useState("");

  const [usage, setUsage] = useState(null);
  const [usageStatus, setUsageStatus] = useState("loading");

  useEffect(() => () => searchController.current?.abort(), []);

  useEffect(() => {
    if (user?.authProvider !== "firebase") return undefined;
    let cancelled = false;
    (async () => {
      try {
        const response = await apiRequest("/api/billing/usage");
        const result = await readJsonSafely(response);
        if (cancelled) return;
        if (response.ok && result.usage) {
          setUsage(result);
          setUsageStatus("loaded");
        } else {
          setUsageStatus("error");
        }
      } catch {
        if (!cancelled) setUsageStatus("error");
      }
    })();
    return () => { cancelled = true; };
  }, [user?.authProvider]);

  const aiAccess = useMemo(() => getAiAccess(user, usage, usageStatus), [user, usage, usageStatus]);
  const handleUsage = useCallback((research) => {
    setUsage((current) => (current ? { ...current, usage: { ...current.usage, research } } : current));
  }, []);

  const commitLibrary = useCallback((nextLibrary, message) => {
    libraryRef.current = nextLibrary;
    setLibrary(nextLibrary);
    try {
      window.localStorage.setItem(RESEARCH_LIBRARY_KEY, JSON.stringify(nextLibrary));
      if (message !== undefined) setLibraryMessage(message);
    } catch {
      setLibraryMessage("Could not save your library in this browser. Check available storage and try again.");
    }
  }, []);

  const savePaper = useCallback((paper) => {
    const current = libraryRef.current;
    if (current.some((item) => item.id === paper.id)) return;
    if (current.length >= RESEARCH_LIBRARY_LIMIT) {
      setLibraryMessage(`Your library holds up to ${RESEARCH_LIBRARY_LIMIT} papers. Remove one before adding another.`);
      setTab("library");
      return;
    }
    commitLibrary([createLibraryItem(paper), ...current], `Saved “${paper.title}”.`);
  }, [commitLibrary]);

  const updateLibraryItem = useCallback((itemId, updates) => {
    const current = libraryRef.current;
    const target = current.find((item) => item.id === itemId);
    if (!target || Object.entries(updates).every(([key, value]) => target[key] === value)) return;
    commitLibrary(current.map((item) => (item.id === itemId ? { ...item, ...updates } : item)), "");
  }, [commitLibrary]);

  const removeLibraryItem = useCallback((itemId) => {
    commitLibrary(libraryRef.current.filter((item) => item.id !== itemId), "Paper removed from your library.");
  }, [commitLibrary]);

  const savedIds = useMemo(() => new Set(library.map((item) => item.id)), [library]);

  const runSearch = useCallback(async (rawParams) => {
    const params = normalizeSearchParams(rawParams, CURRENT_YEAR);
    if (!params.keywords) {
      setSearchError("Enter keywords to search for, e.g. “crop yield prediction”.");
      return;
    }
    searchController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    setSearchError("");
    setIsSearching(true);
    setPdfOnly(false);
    setTab("search");
    try {
      const page = await fetchWorks(params, 1, controller.signal);
      setResults({ params, papers: page.papers, total: page.total, excluded: page.excluded, pages: 1 });
      setSearchParams({ q: params.keywords }, { replace: true });
    } catch (error) {
      if (error.name !== "AbortError") setSearchError(error.message);
    } finally {
      if (searchController.current === controller) {
        searchController.current = null;
        setIsSearching(false);
      }
    }
  }, [setSearchParams]);

  // Run a search passed in the URL (?q=…), e.g. from the Research Planner.
  // Runs once per mount; a repeated run (React StrictMode) aborts and replaces the first request.
  const initialQuery = useRef(searchParams.get("q"));
  const runSearchRef = useRef(runSearch);
  runSearchRef.current = runSearch;
  useEffect(() => {
    if (initialQuery.current) runSearchRef.current({ ...createDefaultSearch(CURRENT_YEAR), keywords: initialQuery.current });
  }, []);

  const loadMore = async () => {
    if (!results) return;
    const controller = new AbortController();
    searchController.current?.abort();
    searchController.current = controller;
    setIsLoadingMore(true);
    setSearchError("");
    try {
      const page = await fetchWorks(results.params, results.pages + 1, controller.signal);
      setResults((current) => {
        const known = new Set(current.papers.map((paper) => paper.id));
        return {
          ...current,
          papers: [...current.papers, ...page.papers.filter((paper) => !known.has(paper.id))],
          excluded: current.excluded + page.excluded,
          pages: current.pages + 1,
        };
      });
    } catch (error) {
      if (error.name !== "AbortError") setSearchError(error.message);
    } finally {
      if (searchController.current === controller) searchController.current = null;
      setIsLoadingMore(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    runSearch(form);
  };

  const updateForm = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "fromYear" && Number(value) > Number(current.toYear)) next.toYear = value;
      if (field === "toYear" && Number(value) < Number(current.fromYear)) next.fromYear = value;
      return next;
    });
  };

  const persistSavedSearches = (nextSearches, message) => {
    try {
      window.localStorage.setItem(SAVED_RESEARCH_SEARCHES_KEY, JSON.stringify(nextSearches));
      setSavedSearches(nextSearches);
      setSavedSearchMessage(message);
    } catch {
      setSavedSearchMessage("Could not update saved searches in this browser. Check available storage and try again.");
    }
  };

  const saveSearch = (event) => {
    event.preventDefault();
    if (!results) return;
    const name = savedSearchName.trim() || results.params.keywords;
    const existing = savedSearches.find((search) => search.name.toLowerCase() === name.toLowerCase());
    const nextSearch = { id: existing?.id || `research-${Date.now()}`, name: name.slice(0, 50), filters: results.params, updatedAt: new Date().toISOString() };
    persistSavedSearches([nextSearch, ...savedSearches.filter((search) => search.id !== nextSearch.id)].slice(0, SAVED_SEARCH_LIMIT), `Saved “${nextSearch.name}”. Find it under Saved searches.`);
    setSavedSearchName("");
  };

  const runSavedSearch = (search) => {
    setForm(search.filters);
    runSearch(search.filters);
  };

  const downloadResults = () => {
    downloadFile(["﻿", createResultsCsv(results.papers)], "albero-research-results.csv", "text/csv;charset=utf-8");
  };

  const visiblePapers = results ? (pdfOnly ? results.papers.filter((paper) => paper.pdfUrl) : results.papers) : [];
  const tabs = [
    { value: "search", label: "Search" },
    { value: "library", label: `My Library (${library.length})` },
    { value: "saved", label: `Saved searches (${savedSearches.length})` },
  ];

  return (
    <main className="page-shell rp-page">
      <div className="wrap rp-wrap">
        <header className="rp-header">
          <div>
            <p className="rp-eyebrow">Research</p>
            <h1>Research papers</h1>
            <p className="rp-lede">Search millions of scholarly works by keyword, save the useful ones, and export citations for your project report or thesis.</p>
          </div>
          <Link className="secondary-button" to="/research/maker">Plan a research project <ArrowRight size={16} /></Link>
        </header>

        <div className="rp-tabs" role="tablist" aria-label="Research sections">
          {tabs.map((item) => (
            <button
              key={item.value}
              id={`rp-tab-${item.value}`}
              type="button"
              role="tab"
              aria-selected={tab === item.value}
              aria-controls={`rp-panel-${item.value}`}
              className={tab === item.value ? "is-active" : ""}
              onClick={() => setTab(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "search" && (
          <section id="rp-panel-search" role="tabpanel" aria-labelledby="rp-tab-search" className="rp-panel-body">
            <form className="rp-search" onSubmit={handleSubmit} role="search">
              <label className="rp-search-main" htmlFor="rp-keywords">
                <span>What are you researching?</span>
                <span className="rp-input-icon rp-input-large">
                  <Search size={20} aria-hidden="true" />
                  <input
                    id="rp-keywords"
                    type="search"
                    required
                    maxLength={200}
                    value={form.keywords}
                    onChange={updateForm("keywords")}
                    placeholder="e.g. crop yield prediction machine learning"
                  />
                </span>
              </label>
              <button type="submit" className="primary-button rp-search-button" disabled={isSearching}>
                {isSearching ? <LoaderCircle size={17} className="rp-spin" /> : <Search size={17} />}
                {isSearching ? "Searching…" : "Search papers"}
              </button>
              <div className="rp-refine">
                <label className="rp-field" htmlFor="rp-field-id">
                  <span>Subject area</span>
                  <select id="rp-field-id" value={form.fieldId} onChange={updateForm("fieldId")}>
                    <option value="">All subject areas</option>
                    {OPENALEX_FIELDS.map((field) => <option key={field.id} value={field.id}>{field.label}</option>)}
                  </select>
                </label>
                <label className="rp-field" htmlFor="rp-from-year">
                  <span>From</span>
                  <select id="rp-from-year" value={form.fromYear} onChange={updateForm("fromYear")}>
                    {YEAR_OPTIONS.map((year) => <option key={year}>{year}</option>)}
                  </select>
                </label>
                <label className="rp-field" htmlFor="rp-to-year">
                  <span>To</span>
                  <select id="rp-to-year" value={form.toYear} onChange={updateForm("toYear")}>
                    {YEAR_OPTIONS.map((year) => <option key={year}>{year}</option>)}
                  </select>
                </label>
                <label className="rp-field" htmlFor="rp-work-type">
                  <span>Type</span>
                  <select id="rp-work-type" value={form.workType} onChange={updateForm("workType")}>
                    {WORK_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                  </select>
                </label>
                <label className="rp-field" htmlFor="rp-sort">
                  <span>Sort by</span>
                  <select id="rp-sort" value={form.sort} onChange={updateForm("sort")}>
                    {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <label className="rp-check" htmlFor="rp-open-access">
                  <input id="rp-open-access" type="checkbox" checked={form.openAccessOnly} onChange={updateForm("openAccessOnly")} />
                  Open access only
                </label>
              </div>
            </form>
            {searchError && <p className="rp-alert" role="alert">{searchError}</p>}
            {libraryMessage && <p className="rp-status" role="status">{libraryMessage}</p>}

            {isSearching && <div className="rp-loading" role="status"><LoaderCircle size={28} className="rp-spin" aria-hidden="true" /> Searching papers…</div>}

            {!isSearching && !results && !searchError && (
              <div className="rp-empty">
                <strong>Start with a few specific keywords.</strong>
                <p>Try the problem and method together, like “traffic prediction LSTM” or “concrete strength fly ash”. Add a subject area to narrow the results.</p>
              </div>
            )}

            {!isSearching && results && (
              <section className="rp-results" aria-labelledby="rp-results-heading">
                <div className="rp-results-head">
                  <div>
                    <h2 id="rp-results-heading">
                      {results.total ? `${results.total.toLocaleString("en-IN")} papers for “${results.params.keywords}”` : `No papers found for “${results.params.keywords}”`}
                    </h2>
                    <p className="rp-muted">{describeSearch(results.params)}</p>
                    {results.excluded > 0 && <p className="rp-muted">{results.excluded} retracted record{results.excluded === 1 ? " was" : "s were"} hidden.</p>}
                  </div>
                  {results.papers.length > 0 && (
                    <div className="rp-actions">
                      <button type="button" className={pdfOnly ? "rp-chip is-on" : "rp-chip"} aria-pressed={pdfOnly} onClick={() => setPdfOnly((value) => !value)}>
                        Has PDF
                      </button>
                      <button type="button" className="secondary-button" onClick={downloadResults}>
                        <Download size={16} /> Download CSV
                      </button>
                    </div>
                  )}
                </div>
                {results.papers.length > 0 && (
                  <form className="rp-save-search" onSubmit={saveSearch}>
                    <label htmlFor="rp-saved-name">Save this search</label>
                    <div className="rp-inline">
                      <input id="rp-saved-name" type="text" maxLength={50} value={savedSearchName} onChange={(event) => setSavedSearchName(event.target.value)} placeholder={results.params.keywords} />
                      <button type="submit" className="secondary-button">Save search</button>
                    </div>
                  </form>
                )}
                {savedSearchMessage && <p className="rp-status" role="status">{savedSearchMessage}</p>}

                {results.papers.length === 0 ? (
                  <div className="rp-empty">
                    <strong>No matching papers.</strong>
                    <p>Try fewer or broader keywords, widen the year range, choose “All subject areas”, or switch the work type.</p>
                  </div>
                ) : (
                  <>
                    {pdfOnly && <p className="rp-muted" aria-live="polite">Showing {visiblePapers.length} of {results.papers.length} loaded papers that list a direct PDF.</p>}
                    <div className="rp-list">
                      {visiblePapers.map((paper) => (
                        <PaperCard key={paper.id} paper={paper} isSaved={savedIds.has(paper.id)} onSave={savePaper} aiAccess={aiAccess} onUsage={handleUsage} />
                      ))}
                    </div>
                    {canLoadMore(results.pages, results.total) && (
                      <button type="button" className="secondary-button rp-load-more" onClick={loadMore} disabled={isLoadingMore}>
                        {isLoadingMore ? <LoaderCircle size={16} className="rp-spin" /> : null}
                        {isLoadingMore ? "Loading…" : `Load more (${results.papers.length} of ${results.total.toLocaleString("en-IN")} shown)`}
                      </button>
                    )}
                  </>
                )}
                <p className="rp-muted rp-attribution">
                  Paper data from <a href="https://openalex.org" target="_blank" rel="noreferrer">OpenAlex</a>. Full-text access is controlled by each publisher or repository.
                </p>
              </section>
            )}
          </section>
        )}

        {tab === "library" && (
          <section id="rp-panel-library" role="tabpanel" aria-labelledby="rp-tab-library">
            <LibraryPanel library={library} message={libraryMessage} onUpdate={updateLibraryItem} onRemove={removeLibraryItem} onMessage={setLibraryMessage} />
          </section>
        )}

        {tab === "saved" && (
          <section id="rp-panel-saved" role="tabpanel" aria-labelledby="rp-tab-saved" className="rp-panel-body">
            <p className="rp-muted">Saved searches stay in this browser on this device. Email alerts are not available.</p>
            {savedSearchMessage && <p className="rp-status" role="status">{savedSearchMessage}</p>}
            {savedSearches.length === 0 ? (
              <div className="rp-empty">
                <strong>No saved searches yet.</strong>
                <p>Run a search, then use “Save this search” above the results to come back to it later.</p>
              </div>
            ) : (
              <ul className="rp-saved-list">
                {savedSearches.map((search) => (
                  <li key={search.id} className="rp-card">
                    <div>
                      <strong>{search.name}</strong>
                      <p className="rp-muted">“{search.filters.keywords}” · {describeSearch(search.filters)}</p>
                    </div>
                    <div className="rp-actions">
                      <button type="button" className="primary-button" onClick={() => runSavedSearch(search)}>Run search</button>
                      <button
                        type="button"
                        className="rp-action rp-action-danger"
                        onClick={() => persistSavedSearches(savedSearches.filter((item) => item.id !== search.id), "Saved search removed.")}
                        aria-label={`Remove saved search ${search.name}`}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
