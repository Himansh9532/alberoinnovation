import assert from "node:assert/strict";
import test from "node:test";
import {
  buildOpenAlexWorksUrl,
  canLoadMore,
  createDefaultSearch,
  getYearOptions,
  normalizeSearchParams,
  parseOpenAlexResponse,
  sanitizeKeywords,
} from "./research-search.js";

test("the query uses only the keywords, searched in titles and abstracts", () => {
  const params = { ...createDefaultSearch(2026), keywords: "crop yield, machine learning", fieldId: "17", sort: "cited_by_count:desc" };
  const url = new URL(buildOpenAlexWorksUrl(params, 2));
  const filter = url.searchParams.get("filter");
  assert.match(filter, /^title_and_abstract\.search:crop yield machine learning,/);
  assert.match(filter, /primary_topic\.field\.id:17/);
  assert.match(filter, /type:article/);
  assert.doesNotMatch(filter, /B\.Tech|& IT/);
  assert.equal(url.searchParams.get("search"), null);
  assert.equal(url.searchParams.get("sort"), "cited_by_count:desc");
  assert.equal(url.searchParams.get("page"), "2");
});

test("keywords drop OpenAlex filter syntax characters", () => {
  assert.equal(sanitizeKeywords("  a, b | c  "), "a b c");
});

test("year options include the minimum year and the default floor", () => {
  const years = getYearOptions(2026);
  assert.equal(years[0], "2026");
  assert.equal(years.at(-1), "1950");
  assert.ok(years.includes(createDefaultSearch(2026).fromYear));
});

test("old branch/course saved searches are upgraded to keyword searches", () => {
  const upgraded = normalizeSearchParams({ branch: "Computer Science & IT", course: "BCA", domain: "Data Science", fromYear: "1800", toYear: "2024", sort: "bogus" }, 2026);
  assert.equal(upgraded.keywords, "Data Science");
  assert.equal(upgraded.fromYear, "1950");
  assert.equal(upgraded.sort, "relevance_score:desc");
});

test("results keep server order, hide retracted works and report the total", () => {
  const parsed = parseOpenAlexResponse({
    meta: { count: 120 },
    results: [
      { id: "W1", title: "No PDF", cited_by_count: 90, type: "article" },
      { id: "W2", title: "Has PDF", cited_by_count: 10, best_oa_location: { pdf_url: "https://x.org/a.pdf", landing_page_url: "https://x.org/a" } },
      { id: "W3", title: "Retracted", is_retracted: true },
    ],
  });
  assert.deepEqual(parsed.papers.map((paper) => paper.id), ["W1", "W2"]);
  assert.equal(parsed.papers[1].pdfUrl, "https://x.org/a.pdf");
  assert.equal(parsed.papers[0].journal, "");
  assert.equal(parsed.excluded, 1);
  assert.equal(parsed.total, 120);
  assert.equal(canLoadMore(1, 120), true);
  assert.equal(canLoadMore(5, 120), false);
});
