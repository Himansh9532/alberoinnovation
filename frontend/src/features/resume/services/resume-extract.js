/**
 * Resume file → { text, meta } for the ATS engine (shared/ats/ats-engine.js).
 *
 * Runs in the browser; the file never leaves the device. Heavy parsers
 * (pdf.js, mammoth) are imported on demand.
 *
 * meta: { kind: 'pdf'|'docx'|'text', pages, multiColumn, hasTables, hasImages, requiresOcr, warning }
 *
 * Used by the Resume Hub and the public /ats-checker page — keep the
 * signature of extractResumeFile stable.
 */
import { detectColumnLayout, extractPdfResumeText } from "./pdf-layout.js";
import { normalizeResumeText } from "./resume-analysis.js";

export const MAX_RESUME_FILE_BYTES = 8 * 1024 * 1024;

export class ResumeExtractionError extends Error {}

export { detectColumnLayout };

export function resumeFileKind(file) {
  const name = String(file?.name || "").toLowerCase();
  if (name.endsWith(".pdf") || file?.type === "application/pdf") return "pdf";
  if (name.endsWith(".docx")) return "docx";
  if (name.endsWith(".doc") || file?.type === "application/msword") return "doc";
  if (name.endsWith(".txt") || name.endsWith(".md") || file?.type === "text/plain") return "text";
  return null;
}

async function fromPdf(file) {
  const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });
  let pdf;
  try {
    pdf = await loadingTask.promise;
  } catch (error) {
    await loadingTask.destroy().catch(() => {});
    if (/password/i.test(`${error?.name} ${error?.message}`)) {
      throw new ResumeExtractionError("This PDF is password-protected. Remove the password and upload it again.");
    }
    throw error;
  }
  try {
    const { text, extraction } = await extractPdfResumeText(pdf);
    let imageCount = 0;
    const imageOps = new Set([pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageMaskXObject].filter(Boolean));
    for (let number = 1; number <= Math.min(pdf.numPages, 3); number += 1) {
      try {
        const page = await pdf.getPage(number);
        const operators = await page.getOperatorList();
        imageCount += operators.fnArray.filter((fn) => imageOps.has(fn)).length;
      } catch {
        // Image detection is best-effort.
      }
    }
    return {
      text,
      meta: {
        kind: "pdf",
        pages: pdf.numPages,
        multiColumn: Boolean(extraction?.multiColumn),
        hasTables: false,
        hasImages: imageCount > 0,
        requiresOcr: Boolean(extraction?.requiresOcr),
        warning: extraction?.warning || "",
      },
    };
  } finally {
    // pdf.js ≥ 4 exposes destroy() on the loading task, not the document proxy.
    await loadingTask.destroy().catch(() => {});
  }
}

async function fromDocx(file) {
  const mammothModule = await import("mammoth/mammoth.browser");
  const mammoth = mammothModule.default || mammothModule;
  const arrayBuffer = await file.arrayBuffer();
  const [{ value: text }, { value: html }] = await Promise.all([
    mammoth.extractRawText({ arrayBuffer }),
    mammoth.convertToHtml({ arrayBuffer }),
  ]);
  return {
    text: normalizeResumeText(text),
    meta: { kind: "docx", pages: null, multiColumn: false, hasTables: /<table[\s>]/i.test(html), hasImages: /<img[\s>]/i.test(html), requiresOcr: false, warning: "" },
  };
}

export async function extractResumeFile(file) {
  const kind = resumeFileKind(file);
  if (kind === "doc") throw new ResumeExtractionError("Old .doc files can't be read reliably. Open it in Word or Google Docs, save it as .docx or export a PDF, then upload again.");
  if (!kind) throw new ResumeExtractionError("Upload a PDF, DOCX or TXT resume.");
  if (file.size > MAX_RESUME_FILE_BYTES) throw new ResumeExtractionError("That file is over 8 MB. Export a smaller PDF and try again.");
  if (file.size === 0) throw new ResumeExtractionError("That file is empty.");

  let result;
  try {
    if (kind === "pdf") result = await fromPdf(file);
    else if (kind === "docx") result = await fromDocx(file);
    else result = { text: normalizeResumeText(await file.text()), meta: { kind: "text", pages: null, multiColumn: false, hasTables: false, hasImages: false, requiresOcr: false, warning: "" } };
  } catch (error) {
    if (error instanceof ResumeExtractionError) throw error;
    console.warn("[resume-extract] extraction failed:", error);
    throw new ResumeExtractionError("That file couldn't be read. If it's a scanned or password-protected PDF, export a text-based PDF instead.");
  }
  if (result.text.replace(/\s/g, "").length < 150) {
    throw new ResumeExtractionError(result.meta.kind === "pdf"
      ? "This PDF looks scanned (a picture of text), so almost nothing can be read — an ATS would see the same blank page. Export your resume as a text-based PDF or DOCX from Word or Google Docs."
      : "Almost no text could be read from that file. An ATS would see the same blank page — export your resume as a text-based PDF or DOCX, not a scan or image.");
  }
  return result;
}
