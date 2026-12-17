/**
 * Resume Builder sections: definitions, default order, content composition,
 * completeness hints and plain-text output. Pure functions (tested in Node).
 */

export const BUILDER_SECTIONS = [
  { id: "summary", label: "Summary", rows: 4, placeholder: "2 to 3 lines: the role you are targeting, your strongest skills and one result you can prove." },
  { id: "education", label: "Education", rows: 4, placeholder: "B.Tech in Computer Science, ABC Institute of Technology, 2021 – 2025\nClass XII (CBSE), XYZ School, 2021, 92%" },
  { id: "skills", label: "Skills", rows: 4, placeholder: "Languages: Python, Java, SQL\nTools: Git, VS Code, Power BI" },
  { id: "projects", label: "Projects", rows: 6, placeholder: "Attendance Tracker (React, Firebase)\n- Built a web app used by 120 students in my class\n- Cut manual attendance time by 15 minutes per lecture" },
  { id: "internships", label: "Internships", rows: 4, entries: "internshipEntries", placeholder: "Keep imported or extra internship details here." },
  { id: "experience", label: "Experience", rows: 4, entries: "experienceEntries", placeholder: "Keep imported or extra work details here." },
  { id: "responsibilities", label: "Positions of Responsibility", rows: 4, placeholder: "Technical Head, Coding Club, 2023 – 2024\n- Organised 6 workshops attended by 300+ students" },
  { id: "activities", label: "Extracurricular Activities", rows: 4, placeholder: "Hackathons, clubs, sports, NSS/NCC, volunteering.\n- Finalist, Smart India Hackathon 2024 (team of 6)" },
  { id: "certifications", label: "Certifications", rows: 3, placeholder: "NPTEL Data Structures and Algorithms (Elite), 2024" },
  { id: "achievements", label: "Achievements", rows: 3, placeholder: "Ranked 2nd of 80 teams in the college coding contest, 2024" },
  { id: "publications", label: "Publications", rows: 3, placeholder: "Author(s), Title, Venue, Year" },
  { id: "languages", label: "Languages", rows: 2, placeholder: "English (fluent), Hindi (native)" },
  { id: "training", label: "Training", rows: 3, placeholder: "Course name, Provider, Year" },
];

export const SECTION_BY_ID = new Map(BUILDER_SECTIONS.map((section) => [section.id, section]));

export const DEFAULT_SECTION_ORDER = ["summary", "education", "skills", "projects", "internships", "experience", "responsibilities", "activities", "certifications", "achievements"];

const LEGACY_SECTION_IDS = { summary: "summary", experience: "experience", education: "education", projects: "projects", skills: "skills", certifications: "certifications", achievements: "achievements", publications: "publications", internships: "internships", training: "training", languages: "languages" };

export function isCustomSection(id) {
  return typeof id === "string" && id.startsWith("custom:") && id.length > 7;
}

/** Normalise a stored section order (handles the old "Summary"/"Experience" capitalised list). */
export function normalizeSectionOrder(order) {
  if (!Array.isArray(order)) return [...DEFAULT_SECTION_ORDER];
  const result = [];
  for (const raw of order) {
    if (typeof raw !== "string") continue;
    const id = isCustomSection(raw) ? raw : LEGACY_SECTION_IDS[raw.toLowerCase()] || (SECTION_BY_ID.has(raw) ? raw : "");
    if (id && !result.includes(id)) result.push(id);
  }
  return result;
}

export function sectionLabel(id, labels = {}) {
  if (labels && typeof labels[id] === "string" && labels[id].trim()) return labels[id].trim();
  if (isCustomSection(id)) return id.slice(7);
  return SECTION_BY_ID.get(id)?.label || id;
}

function bulletize(description) {
  return String(description || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (/^[•*\-–]\s*/.test(line) ? line.replace(/^[•*\-–]\s*/, "- ") : `- ${line}`))
    .join("\n");
}

export function entriesToText(entries) {
  if (!Array.isArray(entries)) return "";
  return entries
    .filter((entry) => entry && [entry.role, entry.company, entry.startDate, entry.endDate, entry.description].some((value) => String(value || "").trim()))
    .map((entry) => {
      const title = [entry.role ? `**${entry.role.trim()}**` : "", entry.company?.trim() || ""].filter(Boolean).join(", ");
      const dates = [entry.startDate, entry.endDate].map((value) => String(value || "").trim()).filter(Boolean).join(" – ");
      return [[title, dates].filter(Boolean).join("\t"), bulletize(entry.description)].filter(Boolean).join("\n");
    })
    .join("\n\n");
}

export function formatCgpa(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/%$/.test(raw)) return `Percentage: ${raw}`;
  const number = Number.parseFloat(raw.replace(/\/.*$/, ""));
  if (Number.isFinite(number) && number > 0 && number <= 10) return `CGPA: ${number}/10`;
  if (Number.isFinite(number) && number > 10 && number <= 100) return `Percentage: ${number}%`;
  return "";
}

export function isValidCgpa(value) {
  const raw = String(value || "").trim();
  return !raw || Boolean(formatCgpa(raw));
}

export function sectionContent(profile = {}, id) {
  const own = String(profile[id] || "").trim();
  const entriesKey = SECTION_BY_ID.get(id)?.entries;
  if (entriesKey) return [entriesToText(profile[entriesKey]), own].filter(Boolean).join("\n\n");
  if (id === "education") {
    const cgpa = formatCgpa(profile.cgpa);
    return [own, cgpa && !own.toLowerCase().includes(cgpa.toLowerCase()) ? cgpa : ""].filter(Boolean).join("\n");
  }
  return own;
}

export const CONTACT_FIELDS = [
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "github", label: "GitHub" },
  { key: "portfolio", label: "Portfolio" },
  { key: "location", label: "Location" },
];

/** The document model every renderer and exporter uses. */
export function buildResumeModel(profile = {}, order = DEFAULT_SECTION_ORDER, labels = {}) {
  return {
    name: String(profile.name || "").trim(),
    headline: String(profile.headline || "").trim(),
    contacts: CONTACT_FIELDS
      .map(({ key, label }) => ({ key, label, value: String(profile[key] || "").trim() }))
      .filter((item) => item.value),
    sections: normalizeSectionOrder(order)
      .map((id) => ({ id, label: sectionLabel(id, labels), content: sectionContent(profile, id) }))
      .filter((section) => section.content),
  };
}

/** Plain resume text (what the ATS engine, cloud sync and AI see). */
export function composeResumeText(model) {
  const contactLine = model.contacts.map(({ label, value }) => `${label}: ${value}`).join(" | ");
  const header = [model.name, model.headline, contactLine].filter(Boolean).join("\n");
  const body = model.sections.map(({ label, content }) => `${label}\n${content.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\t/g, " | ")}`);
  return [header, ...body].filter(Boolean).join("\n\n");
}

const DATE_RANGE = /\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?(?:(?:19|20)\d{2}|present|current|now)\b/i;

/**
 * Real-time completeness hints for one section.
 * @returns {{ status: "empty"|"tip"|"ok", tips: string[] }}
 */
export function sectionHints(id, content, profile = {}) {
  const text = String(content || "").trim();
  if (!text) return { status: "empty", tips: [] };
  const tips = [];
  const words = text.split(/\s+/).filter(Boolean).length;
  const hasNumber = /\d/.test(text.replace(DATE_RANGE, "").replace(/\b(?:19|20)\d{2}\b/g, ""));
  if (id === "summary") {
    if (words < 20) tips.push("Aim for 2 to 3 lines: target role, top skills and one proof point.");
    if (words > 80) tips.push("Trim to under 80 words. Recruiters skim this in seconds.");
  } else if (id === "education") {
    if (!/\b(?:19|20)\d{2}\b/.test(text)) tips.push("Add your graduation year (or expected year).");
    if (!formatCgpa(profile.cgpa) && !/cgpa|gpa|cpi|%|percent/i.test(text)) tips.push("Add your CGPA or percentage. Campus filters check it.");
  } else if (id === "skills") {
    const items = text.split(/[,|\n•·;]/).map((item) => item.replace(/^[^:]*:/, "").trim()).filter(Boolean);
    if (items.length < 6) tips.push("List at least 6 specific skills (languages, tools, frameworks).");
  } else if (id === "projects") {
    if (!/\(|using|stack|built with/i.test(text)) tips.push("Name the tech stack for each project, e.g. “(React, Firebase)”.");
    if (!hasNumber) tips.push("Add a number to at least one project: users, %, time saved, accuracy.");
  } else if (id === "internships" || id === "experience") {
    if (!DATE_RANGE.test(text)) tips.push("Add start and end dates, e.g. “Jun 2024 – Aug 2024”.");
    if (!hasNumber) tips.push("Show one measurable result if you have it.");
  } else if (id === "responsibilities") {
    if (!hasNumber) tips.push("Show scale: team size, budget, event footfall.");
  }
  return { status: tips.length ? "tip" : "ok", tips };
}
