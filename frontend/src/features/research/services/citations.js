// Citation formatting for research papers saved from OpenAlex. Pure functions, unit tested.

const PLACEHOLDER_SOURCES = new Set(["publication details unavailable"]);

export function cleanCitationField(value) {
  return String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

function cleanSource(value) {
  const source = cleanCitationField(value);
  return PLACEHOLDER_SOURCES.has(source.toLowerCase()) ? "" : source;
}

export function bareDoi(value) {
  return cleanCitationField(value).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
}

/** Splits a display name into given and family names. "Last, First" input is respected. */
export function splitAuthorName(name) {
  const clean = cleanCitationField(name);
  if (!clean) return { given: "", family: "" };
  if (clean.includes(",")) {
    const [family, ...rest] = clean.split(",");
    return { given: rest.join(",").trim(), family: family.trim() };
  }
  const parts = clean.split(" ");
  if (parts.length === 1) return { given: "", family: parts[0] };
  return { given: parts.slice(0, -1).join(" "), family: parts[parts.length - 1] };
}

export function toLastFirst(name) {
  const { given, family } = splitAuthorName(name);
  return given ? `${family}, ${given}` : family;
}

function initials(given) {
  return given
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((part) => `${Array.from(part.replace(/\./g, ""))[0] || ""}.`)
    .filter((initial) => initial !== ".")
    .join(" ");
}

function authorList(paper) {
  return (Array.isArray(paper.authors) ? paper.authors : []).map(cleanCitationField).filter(Boolean);
}

function sentenceEnd(text) {
  return /[.?!]$/.test(text) ? text : `${text}.`;
}

/** APA 7th edition reference (plain text, no italics). */
export function formatApaCitation(paper) {
  const authors = authorList(paper).map((name) => {
    const { given, family } = splitAuthorName(name);
    const initialText = initials(given);
    return initialText ? `${family}, ${initialText}` : family;
  });
  let authorText = "";
  if (authors.length === 1) authorText = authors[0];
  else if (authors.length === 2) authorText = `${authors[0]}, & ${authors[1]}`;
  else if (authors.length > 2 && authors.length <= 20) authorText = `${authors.slice(0, -1).join(", ")}, & ${authors[authors.length - 1]}`;
  else if (authors.length > 20) authorText = `${authors.slice(0, 19).join(", ")}, . . . ${authors[authors.length - 1]}`;

  const title = sentenceEnd(cleanCitationField(paper.title) || "Untitled work");
  const year = paper.year ? `(${paper.year}).` : "(n.d.).";
  const source = cleanSource(paper.journal);
  const doi = bareDoi(paper.doi);
  const link = doi ? `https://doi.org/${doi}` : cleanCitationField(paper.sourceUrl);
  const head = authorText ? `${sentenceEnd(authorText)} ${year} ${title}` : `${title} ${year}`;
  return [head, source ? sentenceEnd(source) : "", link].filter(Boolean).join(" ");
}

/** IEEE reference (plain text). */
export function formatIeeeCitation(paper) {
  const authors = authorList(paper).map((name) => {
    const { given, family } = splitAuthorName(name);
    const initialText = initials(given);
    return initialText ? `${initialText} ${family}` : family;
  });
  let authorText = "";
  if (authors.length > 6) authorText = `${authors[0]} et al.`;
  else if (authors.length === 1) authorText = authors[0];
  else if (authors.length === 2) authorText = `${authors[0]} and ${authors[1]}`;
  else if (authors.length > 2) authorText = `${authors.slice(0, -1).join(", ")}, and ${authors[authors.length - 1]}`;

  const title = cleanCitationField(paper.title) || "Untitled work";
  const source = cleanSource(paper.journal);
  const doi = bareDoi(paper.doi);
  const parts = [
    authorText ? `${authorText}, ` : "",
    `"${title}," `,
    source ? `${source}, ` : "",
    paper.year ? `${paper.year}` : "n.d.",
    doi ? `, doi: ${doi}.` : ".",
  ];
  return parts.join("");
}

export function escapeBibTeX(value) {
  const replacements = {
    "\\": "\\textbackslash{}",
    "&": "\\&",
    "%": "\\%",
    "$": "\\$",
    "#": "\\#",
    "_": "\\_",
    "{": "\\{",
    "}": "\\}",
  };
  return String(value || "").replace(/[\\&%$#_{}]/g, (character) => replacements[character]);
}

/** Letters and digits only; accented Latin is transliterated, other scripts are kept. */
export function citationKeyPart(value) {
  return cleanCitationField(value)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

const BIBTEX_TYPES = {
  article: { entry: "article", sourceField: "journal" },
  review: { entry: "article", sourceField: "journal" },
  preprint: { entry: "misc", sourceField: "howpublished", note: "Preprint" },
  book: { entry: "book", sourceField: "publisher" },
  "book-chapter": { entry: "incollection", sourceField: "booktitle" },
  dissertation: { entry: "phdthesis", sourceField: "school" },
  dataset: { entry: "misc", sourceField: "howpublished", note: "Dataset" },
};

const RIS_TYPES = {
  article: { type: "JOUR", sourceTag: "JO" },
  review: { type: "JOUR", sourceTag: "JO" },
  preprint: { type: "UNPB", sourceTag: "T2" },
  book: { type: "BOOK", sourceTag: "PB" },
  "book-chapter": { type: "CHAP", sourceTag: "T2" },
  dissertation: { type: "THES", sourceTag: "PB" },
  dataset: { type: "DATA", sourceTag: "PB" },
};

function createBibTeXEntry(paper, citationKey) {
  const config = BIBTEX_TYPES[paper.type] || { entry: "misc", sourceField: "howpublished" };
  const title = cleanCitationField(paper.title) || "Untitled work";
  const authors = authorList(paper).map(toLastFirst).join(" and ");
  const source = cleanSource(paper.journal);
  const doi = bareDoi(paper.doi);
  const url = cleanCitationField(paper.sourceUrl);
  const fields = [
    ["title", title],
    ["author", authors],
    ["year", paper.year ? String(paper.year) : ""],
    [config.sourceField, source],
    ["doi", doi],
    ["url", url],
    ["note", config.note || ""],
  ].filter(([, value]) => value);
  return [
    `@${config.entry}{${citationKey},`,
    fields.map(([name, value]) => `  ${name} = {${escapeBibTeX(value)}}`).join(",\n"),
    "}",
  ].join("\n");
}

function createRisEntry(paper) {
  const config = RIS_TYPES[paper.type] || { type: "GEN", sourceTag: "T2" };
  const source = cleanSource(paper.journal);
  const doi = bareDoi(paper.doi);
  return [
    `TY  - ${config.type}`,
    `ID  - ${cleanCitationField(paper.id)}`,
    `TI  - ${cleanCitationField(paper.title) || "Untitled work"}`,
    ...authorList(paper).map((author) => `AU  - ${toLastFirst(author)}`),
    paper.year ? `PY  - ${paper.year}` : "",
    source ? `${config.sourceTag}  - ${source}` : "",
    doi ? `DO  - ${doi}` : "",
    cleanCitationField(paper.sourceUrl) ? `UR  - ${cleanCitationField(paper.sourceUrl)}` : "",
    "ER  - ",
  ].filter(Boolean).join("\n");
}

/** Builds a BibTeX (`bib`) or RIS (`ris`) file for the given papers. */
export function createCitationFile(papers, format) {
  if (format === "ris") return papers.map(createRisEntry).join("\n\n");

  const usedKeys = new Map();
  return papers.map((paper, index) => {
    const firstAuthor = splitAuthorName(authorList(paper)[0] || "").family;
    const firstWord = cleanCitationField(paper.title).split(" ").map(citationKeyPart).find((word) => word.length > 3) || "";
    const base = `${citationKeyPart(firstAuthor)}${paper.year || ""}${firstWord}`.toLowerCase() || `paper${index + 1}`;
    const seen = usedKeys.get(base) || 0;
    usedKeys.set(base, seen + 1);
    const key = seen === 0 ? base : `${base}${String.fromCharCode(97 + ((seen - 1) % 26))}${seen > 26 ? seen : ""}`;
    return createBibTeXEntry(paper, key);
  }).join("\n\n");
}
