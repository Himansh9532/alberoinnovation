/**
 * PDF text layout: turns pdf.js text items into reading-order lines.
 *
 * - Groups items into rows by baseline.
 * - Detects a two-column layout (two dense x-clusters separated by a gutter
 *   that almost no row crosses) and reads the left column fully, then the
 *   right column, so columns are not interleaved line by line.
 * - Joins wrapped bullet lines without swallowing the next title.
 *
 * Pure functions; runs in the browser and in Node tests.
 */
import { isLikelySectionHeading, normalizeHeading, normalizeResumeText } from "./resume-analysis.js";

const BULLET_PREFIX = /^\s*[•◦▪▫‣⁃∙·∗*●○■□➢➤►▶✓✔−–—-]\s*/u;
const DATE_LINE = /^(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?(?:19|20)\d{2}\b/i;

function toSpans(items) {
  return (items || [])
    .filter((item) => typeof item?.str === "string" && item.str.trim())
    .map((item) => {
      const x = Number(item.transform?.[4]) || 0;
      const width = Number(item.width) || 0;
      return {
        text: item.str.replace(/\s+/g, " ").trim(),
        x,
        x1: x + width,
        width,
        y: Number(item.transform?.[5]) || 0,
        fontSize: Math.abs(Number(item.transform?.[3]) || Number(item.height) || 10),
      };
    });
}

function groupRows(spans) {
  const rows = [];
  const sorted = [...spans].sort((first, second) => second.y - first.y || first.x - second.x);
  for (const span of sorted) {
    const tolerance = Math.max(1.5, span.fontSize * 0.22);
    let row = rows.find((candidate) => Math.abs(candidate.y - span.y) <= tolerance);
    if (!row) {
      row = { y: span.y, spans: [] };
      rows.push(row);
    }
    row.spans.push(span);
  }
  rows.sort((first, second) => second.y - first.y);
  for (const row of rows) row.spans.sort((first, second) => first.x - second.x);
  return rows;
}

/**
 * Find a vertical gutter that separates two text columns.
 * Returns { multiColumn, gutterX }.
 */
export function findColumnGutter(rows, pageWidth) {
  const width = pageWidth || 612;
  if (rows.length < 8) return { multiColumn: false, gutterX: null };
  const totalChars = rows.reduce((sum, row) => sum + row.spans.reduce((rowSum, span) => rowSum + span.text.length, 0), 0) || 1;
  let best = null;
  for (let gx = width * 0.2; gx <= width * 0.8; gx += 2) {
    let crossing = 0;
    let left = 0;
    let right = 0;
    for (const row of rows) {
      if (row.spans.some((span) => span.x < gx - 1 && span.x1 > gx + 1)) crossing += 1;
      if (row.spans.some((span) => span.x1 <= gx)) left += 1;
      if (row.spans.some((span) => span.x >= gx)) right += 1;
    }
    const balance = Math.min(left, right);
    if (!best || crossing < best.crossing || (crossing === best.crossing && balance > best.balance)) {
      best = { gx, crossing, left, right, balance };
    }
  }
  if (!best) return { multiColumn: false, gutterX: null };
  const { gx, crossing, left, right } = best;
  const rowShare = (count) => count / rows.length;
  if (rowShare(crossing) > 0.12 || rowShare(left) < 0.3 || rowShare(right) < 0.3) return { multiColumn: false, gutterX: null };

  // The right column must be left-aligned (a real column), not right-aligned dates.
  const rightStarts = rows
    .map((row) => row.spans.find((span) => span.x >= gx))
    .filter(Boolean)
    .map((span) => span.x)
    .sort((a, b) => a - b);
  const median = rightStarts[Math.floor(rightStarts.length / 2)];
  const aligned = rightStarts.filter((x) => Math.abs(x - median) <= 6).length / rightStarts.length;
  const chars = (side) => rows.reduce((sum, row) => sum + row.spans
    .filter((span) => (side === "left" ? span.x1 <= gx : span.x >= gx))
    .reduce((rowSum, span) => rowSum + span.text.length, 0), 0) / totalChars;
  if (aligned < 0.6 || chars("left") < 0.15 || chars("right") < 0.2) return { multiColumn: false, gutterX: null };
  return { multiColumn: true, gutterX: gx };
}

function markerLength(text) {
  return text.match(BULLET_PREFIX)?.[0].length || 0;
}

function spansToLines(spans, y, splitGap) {
  const fragments = [];
  let current = [];
  let previous = null;
  for (const span of spans) {
    const gap = previous ? span.x - previous.x1 : 0;
    if (current.length && splitGap && gap > splitGap) {
      fragments.push(current);
      current = [];
    }
    current.push(span);
    previous = span;
  }
  if (current.length) fragments.push(current);
  return fragments.map((fragment) => {
    let text = "";
    let previousSpan = null;
    for (const span of fragment) {
      const gap = previousSpan ? span.x - previousSpan.x1 : 0;
      if (text && gap > Math.max(1, span.fontSize * 0.12) && !text.endsWith(" ")) text += " ";
      text += span.text;
      previousSpan = span;
    }
    const first = fragment[0];
    const firstMarker = markerLength(first.text);
    let textX = first.x;
    if (firstMarker && firstMarker >= first.text.length && fragment[1]) textX = fragment[1].x;
    else if (firstMarker) textX = first.x + (first.width * firstMarker) / Math.max(first.text.length, 1);
    return {
      text: text.replace(/\s+/g, " ").trim(),
      x: first.x,
      textX,
      y,
      fontSize: Math.max(...fragment.map((span) => span.fontSize)),
    };
  }).filter((line) => line.text);
}

/**
 * Lay out one page: returns reading-order lines and whether it is multi-column.
 */
export function layoutPdfPage(items, pageWidth = 612) {
  const width = pageWidth || 612;
  const rows = groupRows(toSpans(items));
  const { multiColumn, gutterX } = findColumnGutter(rows, width);
  if (!multiColumn) {
    return { multiColumn: false, lines: rows.flatMap((row) => spansToLines(row.spans, row.y, width * 0.22)) };
  }
  const header = [];
  const left = [];
  const right = [];
  let inHeader = true;
  for (const row of rows) {
    const crosses = row.spans.some((span) => span.x < gutterX - 1 && span.x1 > gutterX + 1);
    if (inHeader && crosses) {
      header.push(...spansToLines(row.spans, row.y, width * 0.22));
      continue;
    }
    inHeader = false;
    if (crosses) {
      // A stray full-width row inside the columns goes with the side it starts on.
      (row.spans[0].x < gutterX ? left : right).push(...spansToLines(row.spans, row.y, 0));
      continue;
    }
    const leftSpans = row.spans.filter((span) => span.x < gutterX);
    const rightSpans = row.spans.filter((span) => span.x >= gutterX);
    if (leftSpans.length) left.push(...spansToLines(leftSpans, row.y, 0));
    if (rightSpans.length) right.push(...spansToLines(rightSpans, row.y, 0));
  }
  return { multiColumn: true, lines: [...header, ...left, ...right] };
}

/** Boolean column check used by callers that only need the flag. */
export function detectColumnLayout(items, pageWidth) {
  return layoutPdfPage(items, pageWidth).multiColumn;
}

/**
 * Join wrapped bullet continuations. A line continues the previous bullet only
 * when it is indented to the bullet's text (not its marker), sits directly
 * below it and is not a heading or a dated title line.
 */
export function joinWrappedPdfLines(lines) {
  const output = [];
  let previous = null;
  for (const line of lines) {
    const text = line.text;
    if (BULLET_PREFIX.test(text)) {
      output.push(text);
      previous = { index: output.length - 1, markerX: line.x, textX: line.textX ?? line.x, y: line.y, fontSize: line.fontSize || 10 };
      continue;
    }
    const heading = isLikelySectionHeading(text, normalizeHeading(text));
    const fontSize = line.fontSize || previous?.fontSize || 10;
    const continues = previous
      && !heading
      && !DATE_LINE.test(text)
      && line.x > previous.markerX + 1.5
      && Math.abs(line.x - previous.textX) <= Math.max(4, fontSize * 0.6)
      && (typeof line.y !== "number" || typeof previous.y !== "number" || Math.abs(previous.y - line.y) <= fontSize * 2);
    if (continues) {
      output[previous.index] = `${output[previous.index]} ${text}`.replace(/\s+/g, " ").trim();
      previous.y = line.y;
    } else {
      output.push(text);
      previous = null;
    }
  }
  return output.join("\n");
}

/**
 * Extract reading-order text from a pdf.js document proxy.
 * Returns { text, extraction: { pageCount, pages, textItemCount, multiColumn, requiresOcr, warning } }.
 */
export async function extractPdfResumeText(pdfDocument) {
  const pages = [];
  let totalTextItems = 0;
  let multiColumnPages = 0;
  for (let number = 1; number <= pdfDocument.numPages; number += 1) {
    const page = await pdfDocument.getPage(number);
    const content = await page.getTextContent({ includeMarkedContent: false });
    totalTextItems += content.items.length;
    const pageWidth = Math.abs((page.view?.[2] ?? 612) - (page.view?.[0] ?? 0)) || 612;
    const layout = layoutPdfPage(content.items, pageWidth);
    if (layout.multiColumn) multiColumnPages += 1;
    pages.push(joinWrappedPdfLines(layout.lines));
  }
  const text = normalizeResumeText(pages.join("\n\n"));
  const base = { pageCount: pdfDocument.numPages, pages: pdfDocument.numPages, textItemCount: totalTextItems, multiColumn: multiColumnPages > 0 };
  if (!text) {
    return {
      text,
      extraction: { ...base, requiresOcr: true, warning: "This PDF has no selectable text. It may be scanned; OCR is required before analysis." },
    };
  }
  const emptyPage = pages.some((page) => page.replace(/\s/g, "").length < 20);
  const warning = emptyPage
    ? "One or more PDF pages have no selectable text. They may be scanned; OCR is required for complete analysis."
    : text.length < 300
      ? "Only a small amount of selectable text was found. This PDF may be scanned or incompletely extracted; check the source before relying on analysis."
      : "";
  return { text, extraction: { ...base, requiresOcr: emptyPage, warning } };
}
