import assert from "node:assert/strict";
import test from "node:test";
import { buildResearchPlan, createPlanText, getPaperSearchLink, parsePlanKeywords } from "./research-plan.js";

const form = {
  topic: "AI tools in university learning",
  question: "How do students use generative AI?",
  discipline: "Education",
  format: "Literature review",
  method: "Evidence synthesis",
  context: "",
  keywords: "\"generative AI\", higher education, Higher Education",
  objectives: "Compare approaches\n\nList limitations",
  inclusionCriteria: "",
  exclusionCriteria: "",
};

test("whitespace-only topic or question is rejected", () => {
  assert.match(buildResearchPlan({ ...form, question: "   " }).error, /research question/);
  assert.match(buildResearchPlan({ ...form, topic: " \n " }).error, /topic/);
});

test("quoted keywords do not produce doubled quotes and duplicates are removed", () => {
  assert.deepEqual(parsePlanKeywords(form.keywords), ["generative AI", "higher education"]);
  const { outline } = buildResearchPlan(form);
  assert.equal(outline.searchQuery, "\"generative AI\" AND \"higher education\"");
  assert.deepEqual(outline.objectives, ["Compare approaches", "List limitations"]);
});

test("the plan is a snapshot of the submitted form", () => {
  const { outline } = buildResearchPlan(form);
  const text = createPlanText(outline, [{ title: "A paper", authors: ["Priya Sharma"], year: 2024, journal: "J", doi: "", sourceUrl: "https://x.org" }]);
  assert.match(text, /Research format: Literature review/);
  assert.match(text, /Field: Education/);
  assert.match(text, /Sharma, P\. \(2024\)\. A paper\./);
  assert.equal(getPaperSearchLink(outline), "/research?q=generative%20AI%20higher%20education");
});
