import assert from "node:assert/strict";
import test from "node:test";
import { joinWrappedPdfLines, layoutPdfPage, extractPdfResumeText } from "./pdf-layout.js";

const item = (str, x, y, width = str.length * 4.6, size = 10) => ({ str, transform: [1, 0, 0, size, x, y], width });

test("two-column page is read left column first, then right column", () => {
  const left = ["PRIYA SHARMA", "Email: priya@example.com", "EDUCATION", "B.Tech CSE, VIT, 2021-2025", "CGPA 8.4/10", "TECHNICAL SKILLS", "Python, SQL, React", "Git, Docker"];
  const right = ["PROJECTS", "Smart Invoice Generator (React)", "- Built a GST invoice app for 50+ shops.", "- Reduced billing time by 40%.", "INTERNSHIPS", "Software Intern, Infosys, May 2024 - July 2024", "- Implemented REST API endpoints.", "- Improved load time by 25%."];
  const items = [];
  left.forEach((text, index) => items.push(item(text, 6, 820 - index * 12, Math.min(190, text.length * 4.6))));
  right.forEach((text, index) => items.push(item(text, 233, 820 - index * 12, Math.min(330, text.length * 4.6))));
  const layout = layoutPdfPage(items, 596);
  assert.equal(layout.multiColumn, true);
  const text = joinWrappedPdfLines(layout.lines);
  assert.equal(text, [...left, ...right].join("\n"));
});

test("single-column resume with right-aligned dates is not flagged as multi-column", () => {
  const items = [];
  for (let index = 0; index < 20; index += 1) {
    const y = 800 - index * 14;
    if (index % 4 === 0) {
      items.push(item(`Role title ${index} at Company`, 50, y, 150));
      items.push(item(index % 8 ? "Jun 2023 – Aug 2023" : "2021 – 2025", index % 8 ? 470 : 500, y, index % 8 ? 90 : 60));
    } else {
      items.push(item(`- Built and shipped feature number ${index} used by real customers every day`, 50, y, 420));
    }
  }
  assert.equal(layoutPdfPage(items, 612).multiColumn, false);
});

test("wrapped bullets join, but the next project title is not merged into the previous bullet", () => {
  const items = [
    item("PROJECTS", 6, 500),
    item("Smart Billing App (React, Node.js)", 6, 488),
    item("- Built a web app that generates GST-compliant bills for", 6, 476, 260),
    item("50+ small shops.", 15.5, 464, 70),
    item("- Reduced manual billing time by 40% for pilot users.", 6, 452, 250),
    item("Lecture Notes Summarizer (Python, Flask)", 6, 440, 190),
    item("- Developed an NLP tool for 200 students.", 6, 428, 200),
  ];
  const text = joinWrappedPdfLines(layoutPdfPage(items, 596).lines);
  assert.equal(text, [
    "PROJECTS",
    "Smart Billing App (React, Node.js)",
    "- Built a web app that generates GST-compliant bills for 50+ small shops.",
    "- Reduced manual billing time by 40% for pilot users.",
    "Lecture Notes Summarizer (Python, Flask)",
    "- Developed an NLP tool for 200 students.",
  ].join("\n"));
});

test("extraction reports pages, multi-column and scanned pages", async () => {
  const doc = (pages) => ({
    numPages: pages.length,
    getPage: async (number) => ({ view: [0, 0, 596, 842], getTextContent: async () => ({ items: pages[number - 1] }) }),
  });
  const scanned = await extractPdfResumeText(doc([[]]));
  assert.equal(scanned.extraction.requiresOcr, true);
  assert.equal(scanned.extraction.pages, 1);
  const readable = await extractPdfResumeText(doc([[item("Experience", 20, 700), item("Built dashboards for the finance team using Power BI.", 20, 688, 300)]]));
  assert.equal(readable.extraction.multiColumn, false);
  assert.match(readable.text, /Experience\nBuilt dashboards/);
});
