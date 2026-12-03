import assert from "node:assert/strict";
import test from "node:test";
import {
  createLibraryItem,
  createResultsCsv,
  filterLibrary,
  parseStoredLibrary,
  parseStoredSearches,
  toCsvCell,
} from "./research-library.js";

test("CSV cells are quoted and formula-like values are neutralised", () => {
  assert.equal(toCsvCell("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"");
  assert.equal(toCsvCell("+91"), "\"'+91\"");
  assert.equal(toCsvCell("-1"), "\"'-1\"");
  assert.equal(toCsvCell("@cmd"), "\"'@cmd\"");
  assert.equal(toCsvCell("Plain"), "\"Plain\"");
  const csv = createResultsCsv([{ title: "=1+1", authors: ["A"], year: 2024, journal: "", citations: 3, doi: "", sourceUrl: "", pdfUrl: "" }]);
  assert.match(csv, /\r\n"'=1\+1","A","2024"/);
});

test("stored library items are validated and old placeholders cleared", () => {
  const good = { ...createLibraryItem({ id: "W1", title: "T", authors: ["A"] }), journal: "Publication details unavailable" };
  const { items, skipped } = parseStoredLibrary(JSON.stringify([good, { id: 3 }]));
  assert.equal(items.length, 1);
  assert.equal(items[0].journal, "");
  assert.equal(skipped, 1);
});

test("library filter matches title, authors and notes plus status", () => {
  const items = [
    { ...createLibraryItem({ id: "1", title: "Crop yield", authors: ["Priya"] }), notes: "" },
    { ...createLibraryItem({ id: "2", title: "Other", authors: ["Rahul"] }), notes: "about crops", status: "Done" },
  ];
  assert.deepEqual(filterLibrary(items, "crop", "").map((item) => item.id), ["1", "2"]);
  assert.deepEqual(filterLibrary(items, "crop", "Done").map((item) => item.id), ["2"]);
  assert.deepEqual(filterLibrary(items, "rahul", "").map((item) => item.id), ["2"]);
});

test("saved searches from the old form are upgraded; empty ones are skipped", () => {
  const { searches, skipped } = parseStoredSearches(JSON.stringify([
    { id: "a", name: "Old", filters: { branch: "Civil", domain: "Transportation" } },
    { id: "b", name: "New", filters: { keywords: "bridge health monitoring", fieldId: "22" } },
    { id: "c", name: "Empty", filters: {} },
  ]), 2026);
  assert.deepEqual(searches.map((search) => search.filters.keywords), ["Transportation", "bridge health monitoring"]);
  assert.equal(searches[1].filters.fieldId, "22");
  assert.equal(skipped, 1);
});
