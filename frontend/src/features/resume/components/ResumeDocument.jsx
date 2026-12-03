import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { getResumeContactHref, parseResumeContentLine, splitResumeLine } from "../services/resume-formatting.js";
import { getResumeSectionSpacing, MAX_RESUME_SECTION_SPACING, MIN_RESUME_SECTION_SPACING } from "../services/resume-section-spacing.js";
import { getTemplate, normalizeHexColor, RAIL_SECTIONS } from "../data/templates.js";

export const A4_WIDTH_PX = 794;
export const A4_CONTENT_HEIGHT_PX = 1032; // 297mm minus 12mm top/bottom margins at 96 dpi

function InlineText({ text, sectionId }) {
  return parseResumeContentLine(text, sectionId).map((part, index) => (part.bold ? <strong key={index}>{part.text}</strong> : <Fragment key={index}>{part.text}</Fragment>));
}

function SectionBody({ content, sectionId }) {
  const blocks = [];
  for (const raw of String(content || "").split(/\r?\n/)) {
    if (!raw.trim()) {
      if (blocks.length && blocks[blocks.length - 1].type !== "gap") blocks.push({ type: "gap" });
      continue;
    }
    const line = splitResumeLine(raw);
    const last = blocks[blocks.length - 1];
    if (line.bullet) {
      if (last?.type === "list") last.items.push(line);
      else blocks.push({ type: "list", items: [line] });
    } else {
      blocks.push({ type: "line", line });
    }
  }
  return blocks.map((block, index) => {
    if (block.type === "gap") return <span className="rs-doc-gap" aria-hidden="true" key={index} />;
    if (block.type === "list") {
      return <ul key={index}>{block.items.map((item, itemIndex) => <li key={itemIndex}><InlineText text={item.left} sectionId={sectionId} />{item.right && <span className="rs-doc-right">{item.right}</span>}</li>)}</ul>;
    }
    return <p key={index} className={block.line.right ? "rs-doc-row" : undefined}><span><InlineText text={block.line.left} sectionId={sectionId} /></span>{block.line.right && <span className="rs-doc-right">{block.line.right}</span>}</p>;
  });
}

/**
 * The one resume renderer used by the builder preview, template thumbnails,
 * the tailored-draft preview and printing.
 */
export function ResumeDocument({ model, template: templateId, accentColor, photoDataUrl = "", sectionSpacing = {}, onSpacingChange, onRenameSection, placeholder = false }) {
  const template = getTemplate(templateId);
  const accent = normalizeHexColor(accentColor);
  const showPhoto = template.photoOptional && photoDataUrl;
  const renderSection = (section) => {
    const spacing = getResumeSectionSpacing(sectionSpacing, section.id);
    return (
      <section className={`rs-doc-section rs-doc-section--${section.id.replace(/[^a-z]/gi, "")}`} key={section.id} style={{ "--rs-space": `${spacing}px` }}>
        <div className="rs-doc-heading-row">
          <h3 onDoubleClick={onRenameSection ? () => onRenameSection(section.id) : undefined}>{section.label}</h3>
          {onSpacingChange && (
            <span className="rs-doc-spacing" data-noprint>
              <button type="button" onClick={() => onSpacingChange(section.id, -1)} disabled={spacing <= MIN_RESUME_SECTION_SPACING} aria-label={`Less space above ${section.label}`}><Minus size={12} aria-hidden="true" /></button>
              <button type="button" onClick={() => onSpacingChange(section.id, 1)} disabled={spacing >= MAX_RESUME_SECTION_SPACING} aria-label={`More space above ${section.label}`}><Plus size={12} aria-hidden="true" /></button>
            </span>
          )}
        </div>
        <div className="rs-doc-body"><SectionBody content={section.content} sectionId={section.id} /></div>
      </section>
    );
  };
  const rail = template.id === "sidebar" ? model.sections.filter((section) => RAIL_SECTIONS.has(section.id)) : [];
  const main = rail.length ? model.sections.filter((section) => !RAIL_SECTIONS.has(section.id)) : model.sections;

  return (
    <article className={`rs-doc rs-doc--${template.id}${placeholder ? " rs-doc--placeholder" : ""}`} style={{ "--rs-accent": accent }}>
      <header className="rs-doc-header">
        {showPhoto && <img className="rs-doc-photo" src={photoDataUrl} alt="" />}
        <div>
          <h2 className="rs-doc-name">{model.name || "Your Name"}</h2>
          {model.headline && <p className="rs-doc-headline">{model.headline}</p>}
          {model.contacts.length > 0 && (
            <p className="rs-doc-contacts">
              {model.contacts.map(({ key, value }, index) => {
                const href = getResumeContactHref(key, value);
                const external = ["linkedin", "github", "portfolio"].includes(key);
                return (
                  <Fragment key={key}>
                    {index > 0 && <span className="rs-doc-sep" aria-hidden="true"> | </span>}
                    {href ? <a href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined}>{value}</a> : <span>{value}</span>}
                  </Fragment>
                );
              })}
            </p>
          )}
        </div>
      </header>
      {rail.length ? (
        <div className="rs-doc-columns">
          <div className="rs-doc-rail">{rail.map(renderSection)}</div>
          <div className="rs-doc-main">{main.map(renderSection)}</div>
        </div>
      ) : <div className="rs-doc-main">{main.map(renderSection)}</div>}
    </article>
  );
}

/**
 * Shows an A4 ResumeDocument scaled to the container width and reports how
 * full the first page is (1 = exactly one page).
 */
export function ScaledResume({ onPageFill, showPageBreak = false, label, ...documentProps }) {
  const frameRef = useRef(null);
  const pageRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);

  const measureContent = () => {
    const article = pageRef.current?.querySelector(".rs-doc");
    const last = article?.lastElementChild;
    if (article && last) setContentHeight(last.offsetTop + last.offsetHeight - Number.parseFloat(window.getComputedStyle(article).paddingTop || "0"));
  };
  // Content can grow inside the fixed A4 min-height without resizing the page, so re-measure after every render.
  useLayoutEffect(measureContent);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const page = pageRef.current;
    if (!frame || !page) return undefined;
    const measure = () => {
      const width = frame.getBoundingClientRect().width;
      if (width > 0) setScale(Math.min(1.25, width / A4_WIDTH_PX));
      setHeight(page.offsetHeight);
      measureContent();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(page);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (onPageFill && contentHeight) onPageFill(contentHeight / A4_CONTENT_HEIGHT_PX);
  }, [contentHeight, onPageFill]);

  return (
    <div className="rs-scaled" ref={frameRef} style={{ height: height ? Math.ceil(height * scale) : undefined }} aria-label={label} role={label ? "img" : undefined}>
      <div className="rs-scaled-page" ref={pageRef} style={{ transform: `scale(${scale})` }}>
        <ResumeDocument {...documentProps} />
        {showPageBreak && contentHeight > A4_CONTENT_HEIGHT_PX && <div className="rs-page-break" style={{ top: A4_CONTENT_HEIGHT_PX + 45 }} data-noprint><span>Page 2 starts here</span></div>}
      </div>
    </div>
  );
}
