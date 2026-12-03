/**
 * Word (.docx) export of a resume model (see builder-sections.buildResumeModel).
 * The `docx` library is loaded on demand.
 */
import { getPhotoBytes } from "./resume-photo.js";
import { getResumeContactHref, parseResumeContentLine, resumeFileName, splitResumeLine } from "./resume-formatting.js";
import { getResumeSectionSpacing } from "./resume-section-spacing.js";
import { getTemplate, normalizeHexColor, RAIL_SECTIONS } from "../data/templates.js";

const SIZES = {
  classic: { name: 40, heading: 24, body: 21, gap: 60 },
  "modern-clean": { name: 44, heading: 23, body: 21, gap: 60 },
  "classic-serif": { name: 44, heading: 23, body: 21, gap: 60 },
  compact: { name: 34, heading: 21, body: 19, gap: 30 },
  sidebar: { name: 40, heading: 22, body: 20, gap: 50 },
  banner: { name: 44, heading: 24, body: 21, gap: 60 },
};

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadResumeDocx(model, { template: templateId, accentColor, photoDataUrl = "", sectionSpacing = {} } = {}) {
  const { BorderStyle, Document, ExternalHyperlink, HeadingLevel, ImageRun, Packer, Paragraph, ShadingType, TabStopType, Table, TableCell, TableRow, TextRun, WidthType, AlignmentType } = await import("docx");
  const template = getTemplate(templateId);
  const size = SIZES[template.id];
  const accent = normalizeHexColor(accentColor).slice(1);
  const font = template.font;
  const centered = template.align === "center";
  const photoBytes = template.photoOptional && photoDataUrl ? getPhotoBytes(photoDataUrl) : null;

  const headingBorder = template.id === "modern-clean"
    ? { bottom: { color: accent, size: 8, space: 4, style: BorderStyle.SINGLE } }
    : template.id === "sidebar" ? undefined
      : { bottom: { color: "C9D2C5", size: 4, space: 3, style: BorderStyle.SINGLE } };

  const header = [];
  const banner = template.id === "banner";
  header.push(new Paragraph({
    heading: HeadingLevel.TITLE,
    alignment: centered ? AlignmentType.CENTER : undefined,
    shading: banner ? { type: ShadingType.CLEAR, fill: accent, color: "auto" } : undefined,
    children: [
      ...(photoBytes ? [new ImageRun({ data: photoBytes, type: "jpg", transformation: { width: 72, height: 90 } }), new TextRun({ text: "  " })] : []),
      new TextRun({ text: model.name || "Your Name", bold: true, font, size: size.name, color: banner ? "FFFFFF" : template.id === "classic-serif" ? "111111" : accent }),
    ],
    spacing: { after: 40 },
  }));
  if (model.headline) {
    header.push(new Paragraph({ alignment: centered ? AlignmentType.CENTER : undefined, children: [new TextRun({ text: model.headline, font, size: size.body + 1, color: "333333" })], spacing: { after: 40 } }));
  }
  if (model.contacts.length) {
    const runs = model.contacts.flatMap(({ key, value }, index) => {
      const href = getResumeContactHref(key, value);
      const run = new TextRun({ text: value, font, size: size.body - 1, ...(href ? { style: "Hyperlink" } : {}) });
      return [...(index ? [new TextRun({ text: "  |  ", font, size: size.body - 1, color: "666666" })] : []), href ? new ExternalHyperlink({ link: href, children: [run] }) : run];
    });
    header.push(new Paragraph({ alignment: centered ? AlignmentType.CENTER : undefined, children: runs, spacing: { after: 120 } }));
  }

  const sectionParagraphs = (section, narrow = false) => {
    const spacingBefore = getResumeSectionSpacing(sectionSpacing, section.id);
    const paragraphs = [new Paragraph({
      heading: HeadingLevel.HEADING_1,
      keepNext: true,
      border: headingBorder,
      children: [new TextRun({ text: section.label.toUpperCase(), bold: true, font, size: size.heading, color: accent })],
      spacing: { before: Math.max(40, 160 + spacingBefore * 20), after: 60 },
    })];
    for (const rawLine of section.content.split(/\r?\n/)) {
      if (!rawLine.trim()) continue;
      const { bullet, left, right } = splitResumeLine(rawLine);
      paragraphs.push(new Paragraph({
        bullet: bullet ? { level: 0 } : undefined,
        keepLines: true,
        tabStops: right ? [{ type: TabStopType.RIGHT, position: narrow ? 6400 : 10400 }] : undefined,
        children: [
          ...parseResumeContentLine(left, section.id).map((part) => new TextRun({ text: part.text, bold: part.bold, font, size: size.body, color: "1B2A22" })),
          ...(right ? [new TextRun({ text: `\t${right}`, font, size: size.body - 1, color: "444444" })] : []),
        ],
        spacing: { after: size.gap },
      }));
    }
    return paragraphs;
  };

  const children = [...header];
  if (template.id === "sidebar" && model.sections.some((section) => RAIL_SECTIONS.has(section.id))) {
    const rail = model.sections.filter((section) => RAIL_SECTIONS.has(section.id));
    const main = model.sections.filter((section) => !RAIL_SECTIONS.has(section.id));
    const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
    const noBorders = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
    const cell = (items, width, narrow) => new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: noBorders,
      children: items.length ? items.flatMap((section) => sectionParagraphs(section, narrow)) : [new Paragraph({ children: [] })],
    });
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, columnWidths: [3300, 7200], borders: noBorders, rows: [new TableRow({ children: [cell(rail, 3300, true), cell(main, 7200, true)] })] }));
  } else {
    for (const section of model.sections) children.push(...sectionParagraphs(section));
  }

  const document = new Document({
    title: `${model.name || "My"} resume`,
    creator: model.name || "Albero Recruitment AI user",
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 720, right: 720, bottom: 720, left: 720 } } }, children }],
  });
  saveBlob(await Packer.toBlob(document), resumeFileName(model.name));
}
