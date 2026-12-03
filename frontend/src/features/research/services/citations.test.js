import assert from "node:assert/strict";
import test from "node:test";
import {
  citationKeyPart,
  createCitationFile,
  formatApaCitation,
  formatIeeeCitation,
  splitAuthorName,
  toLastFirst,
} from "./citations.js";

const article = {
  id: "https://openalex.org/W1",
  type: "article",
  title: "Crop yield prediction using machine learning",
  authors: ["Priya Sharma", "Rahul K. Verma", "José Müller"],
  year: 2023,
  journal: "Computers and Electronics in Agriculture",
  doi: "https://doi.org/10.1016/j.compag.2023.1",
  sourceUrl: "https://example.org/paper",
};

test("author names split into family and given names", () => {
  assert.deepEqual(splitAuthorName("Rahul K. Verma"), { given: "Rahul K.", family: "Verma" });
  assert.deepEqual(splitAuthorName("Verma, Rahul"), { given: "Rahul", family: "Verma" });
  assert.equal(toLastFirst("Priya Sharma"), "Sharma, Priya");
  assert.equal(toLastFirst("Plato"), "Plato");
});

test("APA citation lists authors with initials, year, source and DOI link", () => {
  assert.equal(
    formatApaCitation(article),
    "Sharma, P., Verma, R. K., & Müller, J. (2023). Crop yield prediction using machine learning. Computers and Electronics in Agriculture. https://doi.org/10.1016/j.compag.2023.1",
  );
  assert.match(formatApaCitation({ ...article, year: 0, authors: [] }), /^Crop yield prediction using machine learning\. \(n\.d\.\)\./);
});

test("IEEE citation uses initials first and et al. after six authors", () => {
  assert.equal(
    formatIeeeCitation(article),
    "P. Sharma, R. K. Verma, and J. Müller, \"Crop yield prediction using machine learning,\" Computers and Electronics in Agriculture, 2023, doi: 10.1016/j.compag.2023.1.",
  );
  const many = { ...article, authors: ["A One", "B Two", "C Three", "D Four", "E Five", "F Six", "G Seven"] };
  assert.match(formatIeeeCitation(many), /^A\. One et al\., /);
});

test("BibTeX uses the entry type that matches the work type", () => {
  const bib = createCitationFile([article], "bib");
  assert.match(bib, /^@article\{sharma2023crop,/);
  assert.match(bib, /journal = \{Computers and Electronics in Agriculture\}/);
  assert.match(bib, /author = \{Sharma, Priya and Verma, Rahul K\. and Müller, José\}/);
  assert.match(bib, /doi = \{10\.1016\/j\.compag\.2023\.1\}/);
  assert.match(createCitationFile([{ ...article, type: "book" }], "bib"), /^@book\{[\s\S]*publisher = /);
  assert.match(createCitationFile([{ ...article, type: "dissertation" }], "bib"), /^@phdthesis\{[\s\S]*school = /);
  assert.match(createCitationFile([{ ...article, type: "dataset" }], "bib"), /^@misc\{[\s\S]*note = \{Dataset\}/);
});

test("BibTeX keys keep non-ASCII letters and stay unique", () => {
  assert.equal(citationKeyPart("Müller"), "Muller");
  assert.equal(citationKeyPart("李"), "李");
  const bib = createCitationFile([
    { ...article, authors: ["Wei 李"] },
    { ...article, authors: ["Wei 李"] },
  ], "bib");
  assert.match(bib, /@article\{李2023crop,/);
  assert.match(bib, /@article\{李2023cropa,/);
});

test("RIS uses the work type and one Last, First author per line", () => {
  const ris = createCitationFile([article, { ...article, type: "book-chapter" }, { ...article, type: "dissertation" }, { ...article, type: "dataset" }, { ...article, type: "book" }], "ris");
  assert.match(ris, /TY {2}- JOUR[\s\S]*AU {2}- Sharma, Priya\nAU {2}- Verma, Rahul K\.\nAU {2}- Müller, José/);
  assert.match(ris, /JO {2}- Computers and Electronics in Agriculture/);
  assert.match(ris, /TY {2}- CHAP/);
  assert.match(ris, /TY {2}- THES/);
  assert.match(ris, /TY {2}- DATA/);
  assert.match(ris, /TY {2}- BOOK/);
  assert.doesNotMatch(createCitationFile([{ ...article, journal: "Publication details unavailable" }], "ris"), /Publication details/);
});
