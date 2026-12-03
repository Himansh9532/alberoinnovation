import test from "node:test";
import assert from "node:assert/strict";
import { detectColumnLayout } from "./resume-extract.js";

const item = (str, x, y, width = 120) => ({ str, transform: [1, 0, 0, 10, x, y], width });

test("single-column page is not flagged", () => {
  const items = Array.from({ length: 30 }, (_, index) => item(`Line ${index} of a normal resume paragraph`, 50, 780 - index * 14, 400));
  assert.equal(detectColumnLayout(items, 612), false);
});

test("sidebar + main column page is flagged", () => {
  const items = [];
  for (let index = 0; index < 25; index += 1) {
    items.push(item(`Skill ${index}`, 40, 780 - index * 14, 110));
    items.push(item(`Experience line ${index} with achievements`, 230, 780 - index * 14, 320));
  }
  assert.equal(detectColumnLayout(items, 612), true);
});

test("label/value rows with varying gaps are not flagged", () => {
  const items = [];
  for (let index = 0; index < 20; index += 1) {
    items.push(item("Project", 50, 780 - index * 14, 60));
    items.push(item("2024", 150 + index * 17, 780 - index * 14, 30));
  }
  assert.equal(detectColumnLayout(items, 612), false);
});
