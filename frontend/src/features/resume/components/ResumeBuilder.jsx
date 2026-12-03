import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, Check, Download, Eye, FileUp, Minus, Pencil, Plus, Printer, Trash2, X } from "lucide-react";
import { validateResumeText } from "../../../../../shared/resume-validation.js";
import { getTemplate, normalizeHexColor, RESUME_TEMPLATES, TEMPLATE_COLORS } from "../data/templates.js";
import {
  BUILDER_SECTIONS,
  buildResumeModel,
  composeResumeText,
  isCustomSection,
  isValidCgpa,
  normalizeSectionOrder,
  SECTION_BY_ID,
  sectionContent,
  sectionHints,
  sectionLabel,
} from "../services/builder-sections.js";
import { downloadResumeDocx } from "../services/docx-export.js";
import { parseResumeBuilderText } from "../services/resume-builder-import.js";
import { resizeResumePhoto } from "../services/resume-photo.js";
import { adjustResumeSectionSpacing, getResumeSectionSpacing, MAX_RESUME_SECTION_SPACING, MIN_RESUME_SECTION_SPACING } from "../services/resume-section-spacing.js";
import { isAtsFriendlyTemplate } from "../services/resume-template-ats.js";
import { parseSavedResumes, profileForSavedVersion, readStoredJson, writeStored } from "../services/resume-store.js";
import { Message } from "./ResumeShared.jsx";
import { ResumeDocument, ScaledResume } from "./ResumeDocument.jsx";
import { printResume } from "./printResume.jsx";

const SAMPLE_PROFILE = {
  name: "Ananya Iyer",
  headline: "B.Tech Computer Science · Aspiring Software Developer",
  email: "ananya@example.com",
  phone: "+91 98765 43210",
  linkedin: "linkedin.com/in/ananya",
  summary: "Final-year CSE student who builds full-stack web apps with React and Node.js.",
  education: "B.Tech in Computer Science, ABC Institute of Technology, 2021 – 2025",
  cgpa: "8.4",
  skills: "Languages: Python, Java, JavaScript, SQL\nTools: React, Node.js, Git",
  projects: "**Campus Events App** (React, Firebase)\n- Built an events portal used by 600+ students",
  internshipEntries: [{ id: "s1", role: "Software Intern", company: "Infosys", startDate: "May 2024", endDate: "Jul 2024", description: "Implemented REST APIs for an HR portal" }],
};

function newId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function EntriesEditor({ label, entries, onChange }) {
  const update = (id, field, value) => onChange(entries.map((entry) => (entry.id === id ? { ...entry, [field]: value } : entry)));
  return (
    <div className="rs-entries">
      {entries.map((entry, index) => (
        <fieldset className="rs-entry" key={entry.id}>
          <legend>{label} {index + 1}</legend>
          <button type="button" className="rs-icon-button rs-entry-remove" onClick={() => onChange(entries.filter((item) => item.id !== entry.id))} aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}><Trash2 size={15} aria-hidden="true" /></button>
          <div className="rs-grid-2">
            <label className="rs-field"><span>Role</span><input value={entry.role || ""} onChange={(event) => update(entry.id, "role", event.target.value)} placeholder="e.g. Data Analyst Intern" /></label>
            <label className="rs-field"><span>Organisation</span><input value={entry.company || ""} onChange={(event) => update(entry.id, "company", event.target.value)} placeholder="Company or lab" /></label>
            <label className="rs-field"><span>Start</span><input value={entry.startDate || ""} onChange={(event) => update(entry.id, "startDate", event.target.value)} placeholder="Jun 2024" /></label>
            <label className="rs-field"><span>End</span><input value={entry.endDate || ""} onChange={(event) => update(entry.id, "endDate", event.target.value)} placeholder="Aug 2024 or Present" /></label>
          </div>
          <label className="rs-field"><span>What you did (one point per line)</span><textarea rows={4} value={entry.description || ""} onChange={(event) => update(entry.id, "description", event.target.value)} placeholder={"Built a dashboard tracking 12 KPIs\nCut report preparation time by 3 hours a week"} /></label>
        </fieldset>
      ))}
      <button type="button" className="secondary-button" onClick={() => onChange([...entries, { id: newId(), role: "", company: "", startDate: "", endDate: "", description: "" }])}><Plus size={15} aria-hidden="true" />Add {label.toLowerCase()}</button>
    </div>
  );
}

function TemplatePicker({ profile, onPick, onColor, expanded, setExpanded }) {
  const template = getTemplate(profile.template);
  const color = normalizeHexColor(profile.templateColor);
  const [customColor, setCustomColor] = useState(color);
  const [colorError, setColorError] = useState("");
  useEffect(() => setCustomColor(color), [color]);
  // Thumbnails show your own resume once it has enough content to judge a layout; otherwise a sample.
  const previewModel = useMemo(() => {
    const own = buildResumeModel(profile, profile.builderSections, profile.sectionLabels);
    return own.sections.length >= 3 ? own : buildResumeModel(SAMPLE_PROFILE, ["summary", "education", "skills", "projects", "internships"]);
  }, [profile]);

  return (
    <section className="rs-card rs-templates" aria-labelledby="rs-template-title">
      <div className="rs-card-head">
        <div>
          <h2 id="rs-template-title">Template: {template.name}</h2>
          <p>{isAtsFriendlyTemplate(template) ? "Single column, ATS-safe." : "Visual layout — great for email and portfolios, but some ATS read it out of order."}</p>
        </div>
        <button type="button" className="secondary-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "Done" : "Change template"}</button>
      </div>
      {expanded && (
        <>
          <div className="rs-template-grid" role="radiogroup" aria-label="Resume template">
            {RESUME_TEMPLATES.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={template.id === item.id} className={`rs-template${template.id === item.id ? " is-selected" : ""}`} onClick={() => onPick(item.id)}>
                <span className="rs-template-thumb" aria-hidden="true"><ScaledResume model={previewModel} template={item.id} accentColor={color} /></span>
                <span className="rs-template-copy">
                  <strong>{item.name}{template.id === item.id && <Check size={14} aria-hidden="true" />}</strong>
                  <span className={`rs-badge ${isAtsFriendlyTemplate(item) ? "rs-badge--ok" : "rs-badge--medium"}`}>{isAtsFriendlyTemplate(item) ? "ATS-safe" : "Visual"}</span>
                  <small>{item.description}</small>
                </span>
              </button>
            ))}
          </div>
          <div className="rs-colors">
            <span id="rs-color-label">Accent colour</span>
            <div role="group" aria-labelledby="rs-color-label">
              {TEMPLATE_COLORS.map((item) => <button key={item.hex} type="button" className={`rs-swatch${color === item.hex ? " is-selected" : ""}`} style={{ background: item.hex }} aria-label={item.name} aria-pressed={color === item.hex} onClick={() => onColor(item.hex)} />)}
            </div>
            <label className="rs-field rs-field--inline">
              <span>Custom hex</span>
              <input value={customColor} maxLength={7} onChange={(event) => {
                const value = event.target.value.trim();
                setCustomColor(value);
                if (/^#[0-9a-f]{6}$/i.test(value)) { setColorError(""); onColor(value.toUpperCase()); } else setColorError("Use a 6-digit hex colour like #1F4E79.");
              }} aria-invalid={Boolean(colorError)} aria-describedby={colorError ? "rs-color-error" : undefined} />
            </label>
            {colorError && <small id="rs-color-error" className="rs-error-text">{colorError}</small>}
          </div>
        </>
      )}
    </section>
  );
}

function SectionCard({ id, index, count, profile, onUpdate, onMove, onRemove, onRename, spacing, onSpacing, renameRequest }) {
  const definition = SECTION_BY_ID.get(id);
  const label = sectionLabel(id, profile.sectionLabels);
  const [renaming, setRenaming] = useState(false);
  const [draftLabel, setDraftLabel] = useState(label);
  const renameInput = useRef(null);
  useEffect(() => {
    if (renameRequest?.id === id) { setDraftLabel(label); setRenaming(true); }
  }, [renameRequest, id, label]);
  useEffect(() => { if (renaming) renameInput.current?.focus(); }, [renaming]);
  const commit = () => {
    const value = draftLabel.replace(/\s+/g, " ").trim().slice(0, 60);
    if (value && value !== label) onRename(id, value);
    setRenaming(false);
  };
  const hints = sectionHints(isCustomSection(id) ? "custom" : id, sectionContent(profile, id), profile);
  const contentKey = id;
  const entriesKey = definition?.entries;
  const fieldId = `rs-section-${id.replace(/[^a-z0-9]/gi, "-")}`;

  return (
    <section className="rs-section-card" aria-labelledby={`${fieldId}-title`}>
      <div className="rs-section-head">
        {renaming ? (
          <input ref={renameInput} className="rs-rename" value={draftLabel} onChange={(event) => setDraftLabel(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") commit(); if (event.key === "Escape") setRenaming(false); }} aria-label={`New name for ${label}`} />
        ) : (
          <h3 id={`${fieldId}-title`}>{label}{hints.status === "ok" && <Check size={15} className="rs-ok-icon" aria-label="Looks complete" />}</h3>
        )}
        <div className="rs-section-tools">
          <button type="button" className="rs-icon-button" onClick={() => { setDraftLabel(label); setRenaming(true); }} aria-label={`Rename ${label}`} title="Rename"><Pencil size={14} aria-hidden="true" /></button>
          <button type="button" className="rs-icon-button" onClick={() => onMove(index, -1)} disabled={index === 0} aria-label={`Move ${label} up`} title="Move up"><ArrowUp size={14} aria-hidden="true" /></button>
          <button type="button" className="rs-icon-button" onClick={() => onMove(index, 1)} disabled={index === count - 1} aria-label={`Move ${label} down`} title="Move down"><ArrowDown size={14} aria-hidden="true" /></button>
          <button type="button" className="rs-icon-button" onClick={() => onSpacing(id, -1)} disabled={spacing <= MIN_RESUME_SECTION_SPACING} aria-label={`Less space above ${label}`} title="Less space above"><Minus size={14} aria-hidden="true" /></button>
          <button type="button" className="rs-icon-button" onClick={() => onSpacing(id, 1)} disabled={spacing >= MAX_RESUME_SECTION_SPACING} aria-label={`More space above ${label}`} title="More space above"><Plus size={14} aria-hidden="true" /></button>
          <button type="button" className="rs-icon-button rs-danger" onClick={() => onRemove(index)} aria-label={`Remove ${label} from this resume`} title="Remove section"><Trash2 size={14} aria-hidden="true" /></button>
        </div>
      </div>
      {entriesKey && <EntriesEditor label={id === "internships" ? "Internship" : "Role"} entries={Array.isArray(profile[entriesKey]) ? profile[entriesKey] : []} onChange={(value) => onUpdate(entriesKey, value)} />}
      {id === "education" && (
        <label className="rs-field rs-field--inline">
          <span>CGPA or percentage</span>
          <input value={profile.cgpa || ""} maxLength={8} inputMode="decimal" onChange={(event) => onUpdate("cgpa", event.target.value)} placeholder="8.4 or 82%" aria-invalid={!isValidCgpa(profile.cgpa)} />
          {!isValidCgpa(profile.cgpa) && <small className="rs-error-text">Enter a CGPA out of 10 (e.g. 8.4) or a percentage (e.g. 82%).</small>}
        </label>
      )}
      <label className="rs-field">
        <span className={entriesKey ? "" : "rs-sr"}>{entriesKey ? "Other details (optional)" : `${label} details`}</span>
        <textarea id={fieldId} rows={definition?.rows || 4} value={profile[contentKey] || ""} onChange={(event) => onUpdate(contentKey, event.target.value)} placeholder={definition?.placeholder || `Add ${label.toLowerCase()} details. Start lines with "- " for bullet points.`} />
      </label>
      {hints.tips.length > 0 && <ul className="rs-hints">{hints.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>}
    </section>
  );
}

function SavedVersions({ storageKey, profile, fullText, documentProps, onLoad }) {
  const [versions, setVersions] = useState(() => parseSavedResumes(readStoredJson(window.localStorage, storageKey, [])));
  const [name, setName] = useState("");
  const [message, setMessage] = useState(null);
  const [preview, setPreview] = useState(null);
  const persist = (next, success) => {
    if (writeStored(window.localStorage, storageKey, next)) {
      setVersions(next);
      setMessage({ tone: "success", text: success });
    } else {
      setMessage({ tone: "error", text: "This browser's storage is full, so the version wasn't saved. Delete an older version and try again." });
    }
  };
  useEffect(() => {
    if (!preview) return undefined;
    const close = (event) => { if (event.key === "Escape") setPreview(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [preview]);
  const versionDocument = (version) => ({ ...documentProps, model: buildResumeModel(version.profile, version.profile.builderSections, version.profile.sectionLabels), template: version.profile.template || documentProps.template, accentColor: version.profile.templateColor || documentProps.accentColor });

  return (
    <section className="rs-card" aria-labelledby="rs-versions-title">
      <h2 id="rs-versions-title">Saved versions</h2>
      <p>Keep a version per kind of job (e.g. “Data Analyst”). Versions are stored in this browser; photos are not copied into them.</p>
      <form className="rs-inline-form" onSubmit={(event) => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) { setMessage({ tone: "error", text: "Give this version a name." }); return; }
        if (!validateResumeText(fullText).valid) { setMessage({ tone: "error", text: "Add more detail (at least two sections) before saving a version." }); return; }
        persist([{ id: newId(), name: trimmed.slice(0, 80), createdAt: Date.now(), resumeText: fullText, profile: profileForSavedVersion(profile) }, ...versions].slice(0, 20), `“${trimmed}” saved.`);
        setName("");
      }}>
        <label className="rs-field"><span className="rs-sr">Version name</span><input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="e.g. Data Analyst version" /></label>
        <button type="submit" className="secondary-button">Save version</button>
      </form>
      {message && <Message tone={message.tone}>{message.text}</Message>}
      {versions.length > 0 && (
        <ul className="rs-versions">
          {versions.map((version) => (
            <li key={version.id}>
              <div><strong>{version.name}</strong><small>{new Date(version.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</small></div>
              <div className="rs-actions">
                <button type="button" className="rs-icon-button" onClick={() => setPreview(version)} aria-label={`Preview ${version.name}`} title="Preview"><Eye size={15} aria-hidden="true" /></button>
                <button type="button" className="rs-icon-button" onClick={() => printResume(versionDocument(version))} aria-label={`Print or save ${version.name} as PDF`} title="Print / PDF"><Printer size={15} aria-hidden="true" /></button>
                <button type="button" className="secondary-button" onClick={() => { if (window.confirm(`Load “${version.name}”? Your current builder details will be replaced.`)) onLoad(version); }}>Load</button>
                <button type="button" className="rs-icon-button rs-danger" onClick={() => { if (window.confirm(`Delete “${version.name}”?`)) persist(versions.filter((item) => item.id !== version.id), "Version deleted."); }} aria-label={`Delete ${version.name}`} title="Delete"><Trash2 size={15} aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {preview && (
        <div className="rs-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreview(null); }}>
          <section className="rs-modal" role="dialog" aria-modal="true" aria-labelledby="rs-preview-title">
            <header><h2 id="rs-preview-title">{preview.name}</h2><button type="button" className="rs-icon-button" onClick={() => setPreview(null)} aria-label="Close preview" autoFocus><X size={18} aria-hidden="true" /></button></header>
            <div className="rs-modal-body"><ScaledResume {...versionDocument(preview)} /></div>
            <footer className="rs-actions">
              <button type="button" className="secondary-button" onClick={() => printResume(versionDocument(preview))}><Printer size={15} aria-hidden="true" />Print / PDF</button>
              <button type="button" className="primary-button" onClick={() => { if (window.confirm(`Load “${preview.name}”? Your current builder details will be replaced.`)) { onLoad(preview); setPreview(null); } }}>Load this version</button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}

export function ResumeBuilder({ store }) {
  const { profile, patchProfile, updateProfile } = store;
  const order = useMemo(() => normalizeSectionOrder(profile.builderSections), [profile.builderSections]);
  const template = getTemplate(profile.template);
  const accent = normalizeHexColor(profile.templateColor);
  const [pickerOpen, setPickerOpen] = useState(() => !profile.template);
  const [mobileView, setMobileView] = useState("edit");
  const [pageFill, setPageFill] = useState(0);
  const [status, setStatus] = useState(null);
  const [pasted, setPasted] = useState("");
  const [importStatus, setImportStatus] = useState(null);
  const [photo, setPhoto] = useState({ busy: false, error: "" });
  const [renameRequest, setRenameRequest] = useState(null);
  const [sectionToAdd, setSectionToAdd] = useState("");
  const [customName, setCustomName] = useState("");

  const model = useMemo(() => buildResumeModel(profile, order, profile.sectionLabels), [profile, order]);
  const fullText = useMemo(() => composeResumeText(model), [model]);
  const wordCount = fullText.split(/\s+/).filter(Boolean).length;
  const documentProps = { model, template: template.id, accentColor: accent, photoDataUrl: profile.photoDataUrl, sectionSpacing: profile.sectionSpacing };
  const handlePageFill = useCallback((value) => setPageFill(value), []);

  const setOrder = (next) => patchProfile({ builderSections: next });
  const move = (index, direction) => {
    const next = [...order];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= next.length) return;
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    setOrder(next);
  };
  const remove = (index) => setOrder(order.filter((_, current) => current !== index));
  const rename = (id, value) => {
    if (isCustomSection(id)) {
      const nextId = `custom:${value}`;
      if (order.includes(nextId)) return;
      patchProfile({ builderSections: order.map((item) => (item === id ? nextId : item)), [nextId]: profile[id] || "", [id]: undefined });
    } else {
      patchProfile({ sectionLabels: { ...(profile.sectionLabels || {}), [id]: value } });
    }
  };
  const spacingFor = (id) => getResumeSectionSpacing(profile.sectionSpacing, id);
  const changeSpacing = (id, direction) => updateProfile("sectionSpacing", adjustResumeSectionSpacing(profile.sectionSpacing || {}, id, direction));
  const available = BUILDER_SECTIONS.filter((section) => !order.includes(section.id));

  const addSection = () => {
    if (sectionToAdd === "__custom__") {
      const label = customName.replace(/\s+/g, " ").trim().slice(0, 60);
      if (!label || order.some((id) => sectionLabel(id, profile.sectionLabels).toLowerCase() === label.toLowerCase())) return;
      setOrder([...order, `custom:${label}`]);
    } else if (sectionToAdd) {
      setOrder([...order, sectionToAdd]);
    }
    setSectionToAdd("");
    setCustomName("");
  };

  const importPasted = () => {
    const result = parseResumeBuilderText(pasted);
    if (result.error || (!result.profile.name && !result.sections.length)) {
      setImportStatus({ tone: "error", text: result.error || "We couldn't find a name or any resume sections in that text." });
      return;
    }
    const cleared = Object.fromEntries([...BUILDER_SECTIONS.map((section) => section.id), ...order.filter(isCustomSection)].map((id) => [id, undefined]));
    patchProfile({ ...cleared, ...result.profile, builderSections: result.sections.map(({ key }) => key), sectionLabels: {} }, { immediate: true });
    setImportStatus({ tone: "success", text: `Filled ${result.sections.length} section${result.sections.length === 1 ? "" : "s"}. Check everything before you save.` });
    setPasted("");
  };

  const saveAsResume = () => {
    const validation = validateResumeText(fullText);
    if (!model.name) {
      setStatus({ tone: "error", text: "Add your full name first." });
      return;
    }
    if (!validation.valid) {
      setStatus({ tone: "error", text: "Not saved yet — add at least two sections with real detail (for example Education and Skills, or Projects) so it reads as a complete resume." });
      return;
    }
    patchProfile({ lastSavedFromBuilder: true }, { immediate: true });
    store.saveResumeText(fullText, { kind: "text" }, "Builder resume saved as your current resume.");
    setStatus({ tone: "success", text: "Saved. The Resume Hub and Tailor to a Job now use this version." });
  };

  const handlePhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhoto({ busy: true, error: "" });
    try {
      updateProfile("photoDataUrl", await resizeResumePhoto(file));
      setPhoto({ busy: false, error: "" });
    } catch (error) {
      setPhoto({ busy: false, error: error.message || "This photo could not be used." });
    }
  };

  const fillPercent = Math.round(pageFill * 100);
  const fillTone = pageFill > 1 ? "over" : pageFill > 0.85 ? "good" : "under";

  return (
    <>
      <header className="rs-page-head">
        <div>
          <span className="rs-eyebrow">Resume</span>
          <h1>Resume Builder</h1>
          <p>Fill in real details — internships, projects, CGPA, positions of responsibility — and watch a one-page, ATS-safe resume take shape.</p>
        </div>
        <div className="rs-actions">
          <button type="button" className="primary-button" onClick={saveAsResume}><Check size={16} aria-hidden="true" />Save as my resume</button>
        </div>
      </header>
      {status && <Message tone={status.tone}>{status.text} {status.tone === "success" && <Link to="/resume/dashboard">See your ATS score</Link>}</Message>}

      <TemplatePicker profile={profile} expanded={pickerOpen} setExpanded={setPickerOpen} onPick={(id) => updateProfile("template", id)} onColor={(hex) => updateProfile("templateColor", hex)} />

      <div className="rs-view-toggle" role="tablist" aria-label="Builder view">
        <button type="button" role="tab" aria-selected={mobileView === "edit"} onClick={() => setMobileView("edit")}>Edit</button>
        <button type="button" role="tab" aria-selected={mobileView === "preview"} onClick={() => setMobileView("preview")}>Preview</button>
      </div>

      <div className={`rs-builder rs-builder--${mobileView}`}>
        <div className="rs-builder-editor">
          <details className="rs-card rs-details">
            <summary>Import from pasted text</summary>
            <p>Paste resume text from a document or an AI tool. We sort it into sections on this device — nothing is sent anywhere. This replaces the details below (template and photo are kept).</p>
            <label className="rs-field"><span className="rs-sr">Resume text to import</span><textarea rows={8} value={pasted} onChange={(event) => { setPasted(event.target.value); setImportStatus(null); }} placeholder={"PRIYA SHARMA\npriya@example.com | +91 98765 43210\n\nEDUCATION\nB.Tech CSE, VIT, 2021 – 2025, CGPA 8.4\n\nPROJECTS\n…"} /></label>
            <button type="button" className="secondary-button" onClick={importPasted} disabled={!pasted.trim()}>Import and fill</button>
            {importStatus && <Message tone={importStatus.tone}>{importStatus.text}</Message>}
          </details>

          <section className="rs-card" aria-labelledby="rs-contact-title">
            <h2 id="rs-contact-title">Your details</h2>
            <div className="rs-grid-2">
              <label className="rs-field"><span>Full name</span><input value={profile.name || ""} autoComplete="name" onChange={(event) => updateProfile("name", event.target.value)} /></label>
              <label className="rs-field"><span>Headline</span><input value={profile.headline || ""} onChange={(event) => updateProfile("headline", event.target.value)} placeholder="B.Tech CSE · Aspiring Data Analyst" /></label>
              <label className="rs-field"><span>Phone</span><input type="tel" autoComplete="tel" value={profile.phone || ""} onChange={(event) => updateProfile("phone", event.target.value)} placeholder="+91 98765 43210" /></label>
              <label className="rs-field"><span>Email</span><input type="email" autoComplete="email" value={profile.email || ""} onChange={(event) => updateProfile("email", event.target.value)} placeholder="you@example.com" /></label>
              <label className="rs-field"><span>LinkedIn</span><input value={profile.linkedin || ""} onChange={(event) => updateProfile("linkedin", event.target.value)} placeholder="linkedin.com/in/your-name" /></label>
              <label className="rs-field"><span>GitHub</span><input value={profile.github || ""} onChange={(event) => updateProfile("github", event.target.value)} placeholder="github.com/your-name" /></label>
              <label className="rs-field"><span>Portfolio (optional)</span><input value={profile.portfolio || ""} onChange={(event) => updateProfile("portfolio", event.target.value)} placeholder="yourname.dev" /></label>
              <label className="rs-field"><span>City</span><input value={profile.location || ""} onChange={(event) => updateProfile("location", event.target.value)} placeholder="Pune" /></label>
            </div>
            {template.photoOptional && (
              <div className="rs-photo">
                <div><strong>Photo (optional)</strong><small>Most Indian and global ATS don't need a photo. It stays in this browser and is not saved to your account.</small></div>
                <label className="secondary-button"><FileUp size={15} aria-hidden="true" />{photo.busy ? "Preparing…" : profile.photoDataUrl ? "Change photo" : "Add photo"}<input className="rs-sr" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} disabled={photo.busy} /></label>
                {profile.photoDataUrl && <button type="button" className="rs-link-button" onClick={() => updateProfile("photoDataUrl", "")}>Remove photo</button>}
                {photo.error && <Message tone="error">{photo.error}</Message>}
              </div>
            )}
          </section>

          {order.map((id, index) => (
            <SectionCard key={id} id={id} index={index} count={order.length} profile={profile} onUpdate={updateProfile} onMove={move} onRemove={remove} onRename={rename} spacing={spacingFor(id)} onSpacing={changeSpacing} renameRequest={renameRequest} />
          ))}
          {!order.length && <Message tone="info">All sections are removed. Add one below.</Message>}

          <section className="rs-card rs-add-section" aria-label="Add a section">
            <label className="rs-field">
              <span>Add a section</span>
              <select value={sectionToAdd} onChange={(event) => setSectionToAdd(event.target.value)}>
                <option value="">Choose…</option>
                {available.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}
                <option value="__custom__">Custom section…</option>
              </select>
            </label>
            {sectionToAdd === "__custom__" && <label className="rs-field"><span>Section name</span><input value={customName} maxLength={60} onChange={(event) => setCustomName(event.target.value)} placeholder="e.g. Hobbies" /></label>}
            <button type="button" className="secondary-button" onClick={addSection} disabled={!sectionToAdd || (sectionToAdd === "__custom__" && !customName.trim())}><Plus size={15} aria-hidden="true" />Add</button>
          </section>

          <SavedVersions storageKey={store.keys.savedResumes} profile={profile} fullText={fullText} documentProps={documentProps} onLoad={(version) => store.restoreSavedVersion(version)} />

          <div className="rs-card rs-danger-zone">
            <button type="button" className="rs-link-button rs-danger" onClick={() => { if (window.confirm("Clear all builder details and your saved resume text? Your template, colour and photo are kept.")) { store.clearResume({ includeBuilder: true }); setStatus(null); } }}><Trash2 size={15} aria-hidden="true" />Clear all details</button>
          </div>
        </div>

        <aside className="rs-builder-preview" aria-label="Live preview">
          <div className="rs-meter" data-tone={fillTone}>
            <div><strong>{pageFill ? (pageFill > 1 ? `About ${Math.ceil(pageFill)} pages` : `${fillPercent}% of one page`) : "—"}</strong><span>{wordCount} words</span></div>
            <span className="rs-bar" role="meter" aria-label="One-page length" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(fillPercent, 100)}><i style={{ width: `${Math.min(fillPercent, 100)}%` }} /></span>
            <small>{fillTone === "over" ? "Over one page — freshers should trim to a single page." : fillTone === "good" ? "A full, single page. Ideal for freshers." : "Room to add a project, internship or achievement."}</small>
          </div>
          <div className="rs-preview-frame">
            <ScaledResume {...documentProps} onPageFill={handlePageFill} showPageBreak onSpacingChange={changeSpacing} onRenameSection={(id) => { setMobileView("edit"); setRenameRequest({ id, at: Date.now() }); }} />
          </div>
          <div className="rs-actions rs-export">
            <button type="button" className="secondary-button" onClick={() => printResume(documentProps)} disabled={!model.name}><Printer size={15} aria-hidden="true" />Print / PDF</button>
            <button type="button" className="secondary-button" onClick={() => void downloadResumeDocx(model, documentProps).catch(() => setStatus({ tone: "error", text: "The Word file could not be created. Please try again." }))} disabled={!model.name}><Download size={15} aria-hidden="true" />Word (.docx)</button>
          </div>
          {!model.name && <p className="rs-muted">Add your name to enable downloads.</p>}
        </aside>
      </div>
    </>
  );
}

export { ResumeDocument };
