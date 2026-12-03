// Research Planner (template only, no AI writing). Pure functions, unit tested.
import { formatApaCitation } from "./citations.js";

export const PLAN_FIELDS = ["Computer Science", "Engineering", "Healthcare", "Business", "Education", "Environmental Science", "Social Science", "Other"];
export const PLAN_FORMATS = ["Research paper", "Literature review", "Systematic review", "Research proposal", "Case study", "Thesis"];
export const PLAN_METHODS = ["Qualitative", "Quantitative", "Mixed methods", "Evidence synthesis", "Case-based analysis"];

const SECTIONS = {
  "Research paper": [
    ["Introduction and problem statement", "Establish the context, explain who is affected, and support the problem with credible evidence."],
    ["Literature and research gap", "Synthesize relevant studies, compare their findings, and state the specific gap this project will address."],
    ["Research aim and objectives", "Translate the question into focused, measurable objectives that can be completed with available evidence."],
    ["Methodology and ethics", "Explain the design, data or participants, sampling, instruments, analysis, consent, and privacy safeguards."],
    ["Results, discussion, and limitations", "Report evidence transparently, relate findings to prior work, and describe uncertainty and limitations."],
    ["Conclusion and implications", "Answer the research question and state practical implications and future research."],
  ],
  "Literature review": [
    ["Review question and scope", "Define the population or subject, concepts, context, date range, and type of evidence covered."],
    ["Search protocol", "Record databases, search date, exact search strings, and any filters so another researcher can reproduce the search."],
    ["Eligibility and screening", "Apply predefined inclusion and exclusion criteria; track duplicate removal and reasons for excluding records."],
    ["Evidence extraction and appraisal", "Capture each study's design, sample, setting, measures, findings, limitations, and quality considerations."],
    ["Thematic synthesis", "Compare evidence across studies, explain agreement or disagreement, and avoid treating a study count as proof."],
    ["Research gaps and conclusion", "Summarize what is established, what remains uncertain, and which questions merit further study."],
  ],
  "Case study": [
    ["Case selection and boundaries", "Define the case, setting, timeframe, unit of analysis, and reason for selecting it."],
    ["Question and analytical framework", "State the case question and define the concepts or framework used to interpret evidence."],
    ["Evidence sources and methods", "Describe documents, observations, interviews, or datasets, how they will be selected, and how evidence will be triangulated."],
    ["Findings and interpretation", "Present evidence by theme or timeline and distinguish direct observations from interpretation."],
    ["Ethics, limitations, and transferability", "Address consent and privacy, explain limits of the case, and state where insights may or may not apply."],
    ["Conclusion", "Answer the case question and identify practical implications or follow-up questions."],
  ],
  "Systematic review": [
    ["Protocol and review question", "Specify the review question, protocol, scope, and whether the protocol will be registered."],
    ["Search strategy", "List databases, platforms, search dates, full search strings, and supplementary search methods."],
    ["Eligibility and study selection", "Define inclusion and exclusion criteria, screening stages, duplicate handling, and exclusion reasons."],
    ["Data extraction and risk of bias", "Predefine extracted fields and an appropriate critical appraisal or risk-of-bias tool."],
    ["Synthesis", "Choose a synthesis method suited to the evidence; explain heterogeneity and avoid unsupported pooling."],
    ["Reporting and limitations", "Document the selection flow, evidence limitations, protocol deviations, and conclusions."],
  ],
  "Research proposal": [
    ["Background and problem", "Explain the context, affected stakeholders, evidence-backed problem, and why it merits investigation."],
    ["Question, aim, and objectives", "Set one answerable main question and aligned objectives that define the project's boundaries."],
    ["Literature and rationale", "Summarize relevant evidence and explain how the proposed project addresses a genuine gap."],
    ["Methods, feasibility, and ethics", "Describe design, data access, analysis, resources, timeline, risks, and required ethical approvals."],
    ["Expected contribution and limitations", "State the intended contribution without promising results and identify foreseeable limitations."],
  ],
  Thesis: [
    ["Introduction and research problem", "Establish the topic, research problem, scope, significance, and main question."],
    ["Critical literature review", "Organize prior work by themes, methods, and debates; identify the gap your thesis addresses."],
    ["Conceptual or theoretical framework", "Define key concepts and explain the framework that guides the study."],
    ["Methods and ethical considerations", "Document design, sampling, instruments, analysis, consent, privacy, and reproducibility."],
    ["Findings and discussion", "Present results clearly and interpret them in relation to the question and literature."],
    ["Conclusion, contribution, and future work", "Answer the question, state the contribution and limitations, and suggest grounded next steps."],
  ],
};

const METHOD_GUIDANCE = {
  Qualitative: "Use interviews, observations, documents, or other text-rich evidence; explain coding, interpretation, researcher reflexivity, and how credibility will be assessed.",
  Quantitative: "Define measurable variables, a justified sample and design, data quality checks, and an analysis plan aligned with the question before examining outcomes.",
  "Mixed methods": "Explain why both qualitative and quantitative evidence are needed, how each strand will be analyzed, and where the findings will be integrated.",
  "Evidence synthesis": "Use a documented search and screening process, predefined eligibility criteria, transparent extraction, and a synthesis method suited to the included studies.",
  "Case-based analysis": "Bound the case and timeframe, justify case selection, triangulate appropriate evidence sources, and distinguish observations from interpretation.",
};

/** Splits comma-separated keywords and removes quote characters users typed themselves. */
export function parsePlanKeywords(value) {
  const seen = new Set();
  return String(value || "")
    .split(/[,;\n]/)
    .map((keyword) => keyword.replace(/["“”„«»]/g, "").replace(/\s+/g, " ").trim())
    .filter((keyword) => {
      const key = keyword.toLowerCase();
      if (!keyword || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function buildSearchQuery(keywords, topic) {
  const terms = keywords.length ? keywords : parsePlanKeywords(topic);
  return terms.map((term) => `"${term}"`).join(" AND ");
}

/** Returns { error } or { outline }; the outline is a snapshot of the submitted form. */
export function buildResearchPlan(form) {
  const topic = String(form.topic || "").trim();
  const question = String(form.question || "").trim();
  if (!topic) return { error: "Enter a research topic." };
  if (!question) return { error: "Enter your main research question." };
  const format = PLAN_FORMATS.includes(form.format) ? form.format : PLAN_FORMATS[0];
  const method = PLAN_METHODS.includes(form.method) ? form.method : "Mixed methods";
  const discipline = PLAN_FIELDS.includes(form.discipline) ? form.discipline : "Other";
  const context = String(form.context || "").trim();
  const keywords = parsePlanKeywords(form.keywords);
  return {
    outline: {
      title: `${topic}: ${format} Plan`,
      topic,
      question,
      discipline,
      format,
      method,
      context,
      approach: `${method} approach in ${discipline}. ${METHOD_GUIDANCE[method]} ${context ? `Study context: ${context}.` : "Define the study setting, population or data source before collecting evidence."}`,
      keywords,
      objectives: String(form.objectives || "").split(/\r?\n/).map((objective) => objective.trim()).filter(Boolean),
      searchQuery: buildSearchQuery(keywords, topic),
      inclusionCriteria: String(form.inclusionCriteria || "").trim(),
      exclusionCriteria: String(form.exclusionCriteria || "").trim(),
      sections: SECTIONS[format],
    },
  };
}

/** Link to the paper finder with the plan's keywords pre-filled. */
export function getPaperSearchLink(outline) {
  const query = (outline.keywords.length ? outline.keywords : [outline.topic]).join(" ").slice(0, 200);
  return `/research?q=${encodeURIComponent(query)}`;
}

export function createPlanText(outline, sources = []) {
  return [
    outline.title,
    "",
    `Field: ${outline.discipline}`,
    `Research format: ${outline.format}`,
    `Methodology: ${outline.method}`,
    "",
    `Research question: ${outline.question}`,
    `Study context: ${outline.context || "To be defined"}`,
    `Keywords: ${outline.keywords.join(", ") || outline.topic}`,
    `Search query: ${outline.searchQuery}`,
    `Inclusion criteria: ${outline.inclusionCriteria || "To be defined"}`,
    `Exclusion criteria: ${outline.exclusionCriteria || "To be defined"}`,
    "",
    "Research objectives:",
    ...(outline.objectives.length ? outline.objectives.map((objective, index) => `${index + 1}. ${objective}`) : ["To be defined"]),
    "",
    "Outline:",
    ...outline.sections.flatMap(([title, guidance], index) => [`${index + 1}. ${title}`, `   ${guidance}`]),
    "",
    "Sources from My Library (APA 7):",
    ...(sources.length ? sources.map((source, index) => `${index + 1}. ${formatApaCitation(source)}`) : ["None selected yet"]),
    "",
    "Planning aid only. Verify sources, facts, ethics requirements, and institutional guidance independently.",
  ].join("\n");
}
