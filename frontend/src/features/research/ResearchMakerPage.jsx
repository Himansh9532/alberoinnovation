import { useMemo, useState } from "react";
import { ArrowRight, Download, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { formatApaCitation } from "./services/citations.js";
import { downloadFile, filterLibrary, parseStoredLibrary, RESEARCH_LIBRARY_KEY } from "./services/research-library.js";
import { buildResearchPlan, createPlanText, getPaperSearchLink, PLAN_FIELDS, PLAN_FORMATS, PLAN_METHODS } from "./services/research-plan.js";
import "./research.css";

const EMPTY_FORM = {
  topic: "",
  question: "",
  discipline: "Computer Science",
  format: "Research paper",
  method: "Mixed methods",
  context: "",
  keywords: "",
  inclusionCriteria: "",
  exclusionCriteria: "",
  objectives: "",
};

function loadLibrary() {
  try {
    return parseStoredLibrary(window.localStorage.getItem(RESEARCH_LIBRARY_KEY)).items;
  } catch {
    return [];
  }
}

export default function ResearchMakerPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [outline, setOutline] = useState(null);
  const [library] = useState(loadLibrary);
  const [selectedIds, setSelectedIds] = useState([]);
  const [sourceFilter, setSourceFilter] = useState("");

  const selectedSources = useMemo(() => library.filter((item) => selectedIds.includes(item.id)), [library, selectedIds]);
  const visibleLibrary = useMemo(() => filterLibrary(library, sourceFilter, ""), [library, sourceFilter]);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = buildResearchPlan(form);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    setFormError("");
    setOutline(result.outline);
  };

  const toggleSource = (itemId) => {
    setSelectedIds((current) => (current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId]));
  };

  const downloadPlan = () => {
    if (!outline) return;
    downloadFile(createPlanText(outline, selectedSources), "albero-research-plan.txt", "text/plain;charset=utf-8");
  };

  return (
    <main className="page-shell rp-page">
      <div className="wrap rp-wrap">
        <header className="rp-header">
          <div>
            <p className="rp-eyebrow">Research</p>
            <h1>Research planner</h1>
            <p className="rp-lede">Clarify your question, method and scope, then leave with a structured plan, a reproducible search query and your chosen sources. This is a planning template — it does not write your paper.</p>
          </div>
          <Link className="secondary-button" to="/research">Search papers <ArrowRight size={16} /></Link>
        </header>

        <section className="rp-section" aria-labelledby="rp-plan-form-heading">
          <h2 id="rp-plan-form-heading">1. Define the question</h2>
          <form className="rp-plan-form" onSubmit={handleSubmit} noValidate>
            <label className="rp-field" htmlFor="rp-topic">
              <span>Research topic</span>
              <input id="rp-topic" type="text" value={form.topic} maxLength={200} onChange={update("topic")} placeholder="e.g. AI tools in university learning" required aria-invalid={formError.includes("topic")} />
            </label>
            <label className="rp-field rp-span-2" htmlFor="rp-question">
              <span>Main research question</span>
              <textarea id="rp-question" value={form.question} maxLength={500} onChange={update("question")} placeholder="What do you want to find out? Keep it focused and answerable." required rows={2} aria-invalid={formError.includes("question")} />
            </label>
            <label className="rp-field" htmlFor="rp-discipline">
              <span>Field of study</span>
              <select id="rp-discipline" value={form.discipline} onChange={update("discipline")}>
                {PLAN_FIELDS.map((field) => <option key={field}>{field}</option>)}
              </select>
            </label>
            <label className="rp-field" htmlFor="rp-format">
              <span>Project format</span>
              <select id="rp-format" value={form.format} onChange={update("format")}>
                {PLAN_FORMATS.map((format) => <option key={format}>{format}</option>)}
              </select>
            </label>
            <label className="rp-field" htmlFor="rp-method">
              <span>Methodology</span>
              <select id="rp-method" value={form.method} onChange={update("method")}>
                {PLAN_METHODS.map((method) => <option key={method}>{method}</option>)}
              </select>
            </label>
            <label className="rp-field" htmlFor="rp-context">
              <span>Population, dataset or study context <small>optional</small></span>
              <input id="rp-context" type="text" value={form.context} maxLength={200} onChange={update("context")} placeholder="e.g. engineering students in Pune colleges" />
            </label>
            <label className="rp-field rp-span-2" htmlFor="rp-plan-keywords">
              <span>Search keywords <small>comma-separated</small></span>
              <input id="rp-plan-keywords" type="text" value={form.keywords} maxLength={300} onChange={update("keywords")} placeholder="e.g. generative AI, higher education, learning outcomes" />
            </label>
            <label className="rp-field rp-span-2" htmlFor="rp-objectives">
              <span>Objectives <small>one per line, optional</small></span>
              <textarea id="rp-objectives" value={form.objectives} maxLength={1200} onChange={update("objectives")} placeholder={"Compare existing approaches\nIdentify reported benefits and limitations"} rows={3} />
            </label>
            <label className="rp-field" htmlFor="rp-inclusion">
              <span>Include evidence that… <small>optional</small></span>
              <textarea id="rp-inclusion" value={form.inclusionCriteria} maxLength={500} onChange={update("inclusionCriteria")} placeholder="e.g. studies involving university learners" rows={2} />
            </label>
            <label className="rp-field" htmlFor="rp-exclusion">
              <span>Exclude evidence that… <small>optional</small></span>
              <textarea id="rp-exclusion" value={form.exclusionCriteria} maxLength={500} onChange={update("exclusionCriteria")} placeholder="e.g. opinion pieces without methods or evidence" rows={2} />
            </label>
            {formError && <p className="rp-alert rp-span-2" role="alert">{formError}</p>}
            <div className="rp-span-2">
              <button type="submit" className="primary-button">Build research plan <ArrowRight size={16} /></button>
            </div>
          </form>
        </section>

        {outline && (
          <section className="rp-section rp-plan" aria-live="polite" aria-labelledby="rp-outline-title">
            <div className="rp-results-head">
              <div>
                <p className="rp-eyebrow">Research plan · {outline.format}</p>
                <h2 id="rp-outline-title">{outline.title}</h2>
              </div>
              <div className="rp-actions">
                <Link className="secondary-button" to={getPaperSearchLink(outline)}>
                  <Search size={16} /> Search papers with these keywords
                </Link>
                <button type="button" className="primary-button" onClick={downloadPlan}><Download size={16} /> Download plan</button>
              </div>
            </div>
            <div className="rp-plan-grid">
              <article className="rp-card">
                <h3>Research question</h3>
                <p>{outline.question}</p>
              </article>
              <article className="rp-card">
                <h3>Suggested approach</h3>
                <p>{outline.approach}</p>
              </article>
              <article className="rp-card">
                <h3>Search strategy starter</h3>
                <p><strong>Keywords:</strong> {outline.keywords.join(", ") || outline.topic}</p>
                <code className="rp-code">{outline.searchQuery}</code>
              </article>
              <article className="rp-card">
                <h3>Evidence boundaries</h3>
                <p><strong>Include:</strong> {outline.inclusionCriteria || "Define which sources or participants are eligible."}</p>
                <p><strong>Exclude:</strong> {outline.exclusionCriteria || "Define which sources or participants are out of scope."}</p>
              </article>
            </div>
            <article className="rp-card">
              <h3>Research objectives</h3>
              {outline.objectives.length
                ? <ol>{outline.objectives.map((objective, index) => <li key={`${index}-${objective}`}>{objective}</li>)}</ol>
                : <p className="rp-muted">Add objectives in the form to define the practical steps for answering your question.</p>}
            </article>
            <article className="rp-card">
              <h3>Outline</h3>
              <ol className="rp-outline">
                {outline.sections.map(([title, guidance]) => (
                  <li key={title}><strong>{title}</strong><p>{guidance}</p></li>
                ))}
              </ol>
            </article>

            <article className="rp-card" aria-labelledby="rp-sources-heading">
              <h3 id="rp-sources-heading">Sources from My Library <span className="rp-muted">({selectedSources.length} selected)</span></h3>
              {library.length === 0 ? (
                <p className="rp-muted">Your library is empty. <Link to={getPaperSearchLink(outline)}>Search papers</Link>, save the relevant ones, then come back to add them to this plan.</p>
              ) : (
                <>
                  <p className="rp-muted">Tick the papers you plan to use. They are added to the downloaded plan as APA references.</p>
                  {library.length > 6 && (
                    <label className="rp-field" htmlFor="rp-source-filter">
                      <span>Filter your library</span>
                      <input id="rp-source-filter" type="search" value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)} placeholder="Title, author or notes" />
                    </label>
                  )}
                  <ul className="rp-source-list">
                    {visibleLibrary.map((item) => (
                      <li key={item.id}>
                        <label className="rp-check" htmlFor={`rp-source-${item.id}`}>
                          <input id={`rp-source-${item.id}`} type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggleSource(item.id)} />
                          <span>{item.title}<small className="rp-muted"> · {item.authors[0] || "Unknown author"}{item.year ? `, ${item.year}` : ""}</small></span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  {selectedSources.length > 0 && (
                    <ol className="rp-reference-list">
                      {selectedSources.map((item) => <li key={item.id}>{formatApaCitation(item)}</li>)}
                    </ol>
                  )}
                </>
              )}
            </article>
            <p className="rp-muted">Planning template only — it does not find or verify sources, establish facts, or replace your guide’s and ethics committee’s advice. Evaluate evidence critically and cite every source you use.</p>
          </section>
        )}
      </div>
    </main>
  );
}
