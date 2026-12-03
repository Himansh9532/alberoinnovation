import test from "node:test";
import assert from "node:assert/strict";
import { clampSidebarWidth, findNavContext, SIDEBAR_DEFAULT_WIDTH } from "./workspace-nav.js";

const groups = [
  { label: "Resume", items: [{ label: "Resume Hub", to: "/resume/dashboard" }, { label: "Builder", to: "/resume/builder" }] },
  { label: "Research", items: [{ label: "Papers", to: "/research" }, { label: "Planner", to: "/research/maker" }] },
];

test("clampSidebarWidth bounds and falls back", () => {
  assert.equal(clampSidebarWidth(120), 200);
  assert.equal(clampSidebarWidth(999), 400);
  assert.equal(clampSidebarWidth("300"), 300);
  assert.equal(clampSidebarWidth(null), SIDEBAR_DEFAULT_WIDTH);
  assert.equal(clampSidebarWidth("abc"), SIDEBAR_DEFAULT_WIDTH);
});

test("findNavContext picks the longest matching item", () => {
  assert.deepEqual(findNavContext(groups, "/research/maker"), ["Research", "Planner"]);
  assert.deepEqual(findNavContext(groups, "/research/"), ["Research", "Papers"]);
  assert.deepEqual(findNavContext(groups, "/research/papers/123"), ["Research", "Papers"]);
  assert.deepEqual(findNavContext(groups, "/researcher"), ["", "Albero Recruitment AI"]);
});

test("findNavContext prefers explicit extras", () => {
  assert.deepEqual(findNavContext(groups, "/resume", { "/resume": ["Resume", "Resume Hub"] }), ["Resume", "Resume Hub"]);
});
