import { SECTION_BY_ID } from "./builder-sections.js";

const SECTION_ALIASES = new Map(Object.entries({
  summary: ["summary", "professional summary", "career summary", "profile", "profile summary", "professional profile", "objective", "career objective", "about me", "about"],
  experience: ["experience", "work experience", "professional experience", "employment history", "employment", "work history", "relevant experience"],
  internships: ["internships", "internship", "internship experience", "industrial training", "summer internship"],
  education: ["education", "academic background", "educational background", "educational qualification", "educational qualifications", "academic qualifications", "academics", "academic details", "qualifications"],
  projects: ["projects", "project", "personal projects", "selected projects", "academic projects", "key projects", "major projects", "project experience"],
  skills: ["skills", "technical skills", "key skills", "core skills", "core competencies", "skill set", "skillset", "skills and tools", "skills & tools", "tech stack"],
  certifications: ["certifications", "certification", "professional certificates", "professional certifications", "certificates", "courses", "courses and certifications", "licenses and certifications"],
  achievements: ["achievements", "awards", "honors", "honours", "accomplishments", "awards and achievements", "achievements and awards", "scholarships"],
  responsibilities: ["positions of responsibility", "position of responsibility", "leadership", "leadership experience", "por"],
  activities: ["extracurricular activities", "extra curricular activities", "extra-curricular activities", "extracurriculars", "co-curricular activities", "hackathons", "hackathons and competitions", "activities", "volunteering", "volunteer experience"],
  publications: ["publications", "research publications", "papers"],
  training: ["training", "trainings"],
  languages: ["languages", "languages known", "language proficiency"],
}).flatMap(([key, aliases]) => aliases.map((alias) => [alias, key])));

function cleanInlineMarkdown(value) {
  return value
    .replace(/^\s{0,6}#{1,6}\s+/, "")
    .replace(/\[([^\]]+)\]\((?:mailto:)?[^)]+\)/gi, "$1")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .trim();
}

function normalizeHeading(value) {
  return cleanInlineMarkdown(value)
    .replace(/^\s*#+\s*/, "")
    .replace(/\s*#+\s*$/, "")
    .replace(/[:：]+$/, "")
    .replace(/\s+&\s+/g, " & ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function isAllCapsLine(line) {
  const value = cleanInlineMarkdown(line).replace(/[:：]+$/, "").trim();
  return value.length > 1
    && value.length <= 55
    && /[A-Z]/.test(value)
    && value === value.toUpperCase()
    && !/[@|]|\d{3,}|https?:|www\./i.test(value);
}

function normalizeLink(value) {
  return value.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

function extractContactValue(text, label, pattern) {
  const labeled = text.match(new RegExp(`(?:^|\\n)\\s*${label}\\s*:\\s*([^\\n]+)`, "i"))?.[1];
  const match = labeled?.match(pattern) || text.match(pattern);
  return match ? match[0].replace(/[),.;]+$/, "") : "";
}

function extractPhone(text) {
  const labeled = text.match(/(?:^|\n|\|)\s*(?:phone|mobile|tel(?:ephone)?)\s*:\s*([^\n|]+)/i)?.[1];
  const candidates = labeled ? [labeled] : text.match(/\+?\d[\d\s().-]{6,}\d/g) || [];
  for (const candidate of candidates) {
    const digits = candidate.replace(/\D/g, "");
    if (digits.length >= 8 && digits.length <= 15) return candidate.trim().replace(/[),.;]+$/, "");
  }
  return "";
}

function sectionKeyForHeading(heading) {
  const section = SECTION_ALIASES.get(normalizeHeading(heading));
  return section || `custom:${toTitleCase(cleanInlineMarkdown(heading).replace(/[:：]+$/, "").trim())}`;
}

function toTitleCase(value) {
  return value === value.toUpperCase()
    ? value.toLowerCase().replace(/\b([a-z])/g, (letter) => letter.toUpperCase())
    : value;
}

const CONTACT_LINE = /^(?:phone|mobile|tel(?:ephone)?|email|e-mail|linkedin|github|portfolio|website)\s*:/i;

export function parseResumeBuilderText(input) {
  const text = String(input || "").replace(/\r\n?/g, "\n").trim();
  if (!text) return { profile: {}, sections: [], error: "Paste resume text to import." };

  const lines = text.split("\n");
  const contentSections = [];
  const preamble = [];
  let currentSection = null;

  for (const line of lines) {
    const markdownHeading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    const heading = markdownHeading?.[2] || line;
    const headingLevel = markdownHeading?.[1].length || 0;
    const recognizedSection = SECTION_ALIASES.has(normalizeHeading(heading));
    const preambleHasName = preamble.some((item) => cleanInlineMarkdown(item));
    // An unknown ALL-CAPS line at the very top is the candidate's name, not a section.
    const plainHeading = !markdownHeading && (recognizedSection || (isAllCapsLine(line) && (preambleHasName || currentSection)));
    const markdownSection = markdownHeading && (recognizedSection || (headingLevel === 2 && (preambleHasName || currentSection)));
    if (markdownSection || plainHeading) {
      currentSection = { key: sectionKeyForHeading(heading), label: cleanInlineMarkdown(heading).replace(/[:：]+$/, "").trim(), lines: [] };
      contentSections.push(currentSection);
      continue;
    }
    if (currentSection) currentSection.lines.push(line);
    else preamble.push(line);
  }

  const preambleText = preamble.join("\n");
  const preambleLines = preamble.map((line) => cleanInlineMarkdown(line)).filter(Boolean);
  const contactPatterns = {
    email: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    linkedin: /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Z0-9_-]+\/?/i,
    github: /(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Z0-9_-]+\/?/i,
  };
  const isContactLine = (line) => CONTACT_LINE.test(line) || contactPatterns.email.test(line) || /\|/.test(line) && /\d{5,}|linkedin|github/i.test(line);
  const contactLines = preambleLines.filter(isContactLine);
  const nonContactLines = preambleLines.filter((line) => !isContactLine(line));
  const contactSource = `${contactLines.join("\n")}\n${preambleText}`;
  const rawName = nonContactLines[0]?.replace(/^#+\s*/, "").trim() || "";
  const profile = {
    name: rawName,
    headline: nonContactLines.slice(1).join(" ").trim(),
    phone: extractPhone(contactSource),
    email: extractContactValue(contactSource, "e?-?mail", contactPatterns.email),
    linkedin: normalizeLink(extractContactValue(contactSource, "linkedin", contactPatterns.linkedin)),
    github: normalizeLink(extractContactValue(contactSource, "github", contactPatterns.github)),
  };

  const sections = [];
  for (const section of contentSections) {
    const content = section.lines.map((line) => {
      const subsectionHeading = line.match(/^\s{0,3}#{3,6}\s+(.+?)\s*#*\s*$/);
      if (subsectionHeading) return `**${cleanInlineMarkdown(subsectionHeading[1])}**`;
      return line
        .replace(/^\s{0,6}#{1,2}\s+/, "")
        .replace(/\[([^\]]+)\]\((?:mailto:)?[^)]+\)/gi, "$1")
        .trim();
    }).join("\n").trim();
    if (!content) continue;
    const existing = sections.find((item) => item.key === section.key);
    if (existing) existing.content = `${existing.content}\n\n${content}`;
    else sections.push({ key: section.key, label: SECTION_BY_ID.get(section.key)?.label || section.key.slice(7), content });
  }

  for (const section of sections) profile[section.key] = section.content;
  profile.experienceEntries = [];
  profile.internshipEntries = [];
  return { profile, sections, error: "" };
}

/** Resume document model (same shape as builder-sections.buildResumeModel) from plain or Markdown text. */
export function buildModelFromText(text) {
  const { profile, sections } = parseResumeBuilderText(text);
  return {
    name: profile.name || "",
    headline: profile.headline || "",
    contacts: [["phone", "Phone"], ["email", "Email"], ["linkedin", "LinkedIn"], ["github", "GitHub"]]
      .map(([key, label]) => ({ key, label, value: profile[key] || "" }))
      .filter((item) => item.value),
    sections: sections.map(({ key, label, content }) => ({ id: key, label, content })),
  };
}
