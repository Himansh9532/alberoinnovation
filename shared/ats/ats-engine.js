/**
 * Albero ATS engine — resume vs job-description scoring.
 *
 * Models how applicant tracking systems and the recruiters using them screen
 * resumes, in the order that matters:
 *
 *   1. Parsing     — can the text be read and mapped to fields (contact,
 *                    sections, dated roles, education)? A resume that parses
 *                    badly loses before keywords are ever compared.
 *   2. Hard skills — the JD's required skills carry the most weight; preferred
 *                    skills count less; company boilerplate counts for nothing.
 *   3. Job title   — recruiters search by title; an exact title in the
 *                    headline/summary lifts ranking.
 *   4. Knock-outs  — years of experience, degree level, CGPA/percentage and
 *                    batch cut-offs (common in Indian campus hiring).
 *   5. Context     — a skill shown inside dated experience or projects beats
 *                    the same skill only listed in a Skills block.
 *   6. Content     — action verbs, measurable results, length, no clutter.
 *
 * Pure functions, no dependencies, runs in the browser and in Node. Nothing is
 * sent anywhere. The score is an estimate of keyword-filter and parser
 * behaviour — vendors do not publish their algorithms — so every point is
 * itemised and explained rather than hidden in one number.
 */

import { SKILL_TAXONOMY, CATEGORY_LABELS } from "./skills-taxonomy.js";

export const ATS_ENGINE_VERSION = "2.0.0";

/* ────────────────────────────────────────────────────────────────────────────
 * Text utilities
 * ──────────────────────────────────────────────────────────────────────────── */

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, value));
const round1 = (value) => Math.round(value * 10) / 10;
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const unique = (values) => [...new Set(values)];

export function normalizeText(text) {
  return String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[­​-‍﻿]/g, "")
    .replace(/ /g, " ")
    .replace(/[‐‑‒]/g, "-")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const BOUNDARY_BEFORE = "(?<![A-Za-z0-9+#])";
const BOUNDARY_AFTER = "(?![A-Za-z0-9+#])";
const LIST_CONTEXT_BEFORE = "(?<=(?:^|[,/|•·(:;]|\\band|\\bin|\\busing|\\bwith|\\bor|\\bof)\\s*)";

/** Build a matcher for one alias; see skills-taxonomy.js for the prefixes. */
function aliasToRegExp(rawAlias) {
  let alias = rawAlias;
  let caseSensitive = false;
  let listOnly = false;
  if (alias.startsWith("!")) {
    listOnly = true;
    caseSensitive = true;
    alias = alias.slice(1);
  } else if (alias.startsWith("=")) {
    caseSensitive = true;
    alias = alias.slice(1);
  }
  const parts = alias.split(/[\s\-_.]+/).filter(Boolean).map(escapeRegExp);
  let body = parts.join("[\\s\\-_./]*");
  // A leading dot is meaningful (".NET").
  if (alias.startsWith(".")) body = `\\.?${body}`;
  const endsInWord = /[A-Za-z]{3,}$/.test(alias) && !caseSensitive;
  if (endsInWord) body += "(?:s|es)?";
  const before = listOnly ? `${LIST_CONTEXT_BEFORE}${BOUNDARY_BEFORE}` : BOUNDARY_BEFORE;
  // "C" must not be "C-level"/"C." and "R" not "R&D".
  const after = listOnly ? `${BOUNDARY_AFTER}(?![&'.\\-]\\w)` : BOUNDARY_AFTER;
  return new RegExp(`${before}${body}${after}`, caseSensitive ? "gm" : "gim");
}

function compileSkill([name, category, aliases, group], index) {
  // The canonical name is a loose alias unless a stricter "=Name"/"!Name" alias already covers it.
  const strictlyCovered = aliases.some((alias) => /^[=!]/.test(alias) && alias.slice(1).toLowerCase() === name.toLowerCase());
  const allAliases = unique(strictlyCovered ? aliases : [name, ...aliases]);
  return {
    id: `s${index}`,
    name,
    category,
    group: group || null,
    soft: category === "soft",
    patterns: allAliases.map(aliasToRegExp),
  };
}

let defaultCompiled = null;
function getCompiledTaxonomy(extraSkills = []) {
  if (!extraSkills.length) {
    defaultCompiled ??= SKILL_TAXONOMY.map(compileSkill);
    return defaultCompiled;
  }
  const known = new Set(SKILL_TAXONOMY.map(([name]) => name.toLowerCase()));
  const extras = extraSkills
    .map((entry) => (typeof entry === "string" ? [entry, "custom", []] : [entry.name, entry.category || "custom", entry.aliases || [], entry.group]))
    .filter(([name]) => name && !known.has(String(name).toLowerCase()));
  return [...SKILL_TAXONOMY, ...extras].map(compileSkill);
}

/** All match positions of a compiled skill in a text. */
function findSkill(skill, text) {
  const hits = [];
  const seen = new Set();
  for (const pattern of skill.patterns) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      if (seen.has(match.index)) continue;
      seen.add(match.index);
      hits.push({ index: match.index, text: match[0] });
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

/* ────────────────────────────────────────────────────────────────────────────
 * Resume structure: sections, contact, dates, education
 * ──────────────────────────────────────────────────────────────────────────── */

export const SECTION_HEADINGS = {
  summary: ["summary", "professional summary", "career summary", "profile", "profile summary", "professional profile", "objective", "career objective", "about me", "about", "introduction"],
  experience: ["experience", "work experience", "professional experience", "employment", "employment history", "work history", "relevant experience", "career history"],
  internships: ["internships", "internship", "internship experience", "industrial training", "industrial experience", "summer internship"],
  education: ["education", "academic", "academics", "academic background", "educational background", "educational qualification", "educational qualifications", "academic qualifications", "qualifications", "academic details", "scholastic record"],
  projects: ["projects", "project", "academic projects", "personal projects", "key projects", "selected projects", "project experience", "major projects"],
  skills: ["skills", "technical skills", "key skills", "core skills", "core competencies", "competencies", "skill set", "skillset", "skills and tools", "skills & tools", "tools", "technologies", "tech stack", "areas of expertise", "expertise", "technical proficiency", "it skills", "software skills"],
  certifications: ["certifications", "certification", "certificates", "licenses and certifications", "licenses & certifications", "courses", "online courses", "trainings", "training", "courses and certifications", "professional development"],
  achievements: ["achievements", "awards", "honors", "honours", "accomplishments", "awards and achievements", "achievements and awards", "scholarships"],
  leadership: ["positions of responsibility", "leadership", "extracurricular activities", "extra curricular activities", "extracurriculars", "co-curricular activities", "volunteering", "volunteer experience", "activities", "hackathons", "hackathons & extra-curricular", "hackathons and extra-curricular", "hackathons & extracurricular", "competitions", "hackathons & competitions"],
  publications: ["publications", "papers", "research publications", "research", "research experience"],
  languages: ["languages", "languages known", "language proficiency"],
  interests: ["hobbies", "interests", "hobbies and interests"],
  personal: ["personal details", "personal information", "personal profile", "personal data"],
  declaration: ["declaration"],
};

const HEADING_LOOKUP = new Map(
  Object.entries(SECTION_HEADINGS).flatMap(([section, headings]) => headings.map((heading) => [heading, section])),
);

function normalizeHeadingLine(line) {
  return line
    .replace(/^\s*\d{1,2}[.)-]\s*/, "")
    .replace(/^[\s#>*•◦▪▫‣⁃∙·∗-]+/, "")
    .replace(/[*_`]/g, "")
    .replace(/[:：|.]+\s*$/, "")
    .replace(/\s+&\s+/g, " & ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Returns the section a line opens, and any content that sits after "Heading:" on the same line. */
function headingOf(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 48) {
    const inline = trimmed.match(/^([A-Za-z &]{3,32})\s*[:：]\s*(.+)$/);
    if (inline) {
      const section = HEADING_LOOKUP.get(normalizeHeadingLine(inline[1]));
      if (section) return { section, rest: inline[2] };
    }
    return null;
  }
  const normalized = normalizeHeadingLine(trimmed);
  if (HEADING_LOOKUP.has(normalized)) return { section: HEADING_LOOKUP.get(normalized), rest: "" };
  const inline = trimmed.match(/^([A-Za-z &]{3,32})\s*[:：]\s*(.+)$/);
  if (inline) {
    const section = HEADING_LOOKUP.get(normalizeHeadingLine(inline[1]));
    if (section) return { section, rest: inline[2] };
  }
  return null;
}

/**
 * Split a resume into sections. Returns line metadata so later passes can
 * ask "which section is character N in?".
 */
export function parseSections(text) {
  const lines = text.split("\n");
  const sections = [];
  const lineSections = [];
  let offset = 0;
  let current = { name: "header", heading: "", start: 0, lines: [] };
  sections.push(current);
  for (const line of lines) {
    let heading = headingOf(line);
    // "Languages: Python, Java" / "Tools: Git" inside a Skills block are sub-labels, not new sections.
    if (heading?.rest && current.name === "skills" && ["skills", "languages", "certifications"].includes(heading.section)) heading = null;
    if (heading) {
      current = { name: heading.section, heading: line.trim(), start: offset, lines: [] };
      sections.push(current);
      if (heading.rest) current.lines.push(heading.rest);
    } else if (line.trim()) {
      current.lines.push(line);
    }
    lineSections.push({ start: offset, end: offset + line.length, section: current.name });
    offset += line.length + 1;
  }
  const found = sections.filter((section) => section.name !== "header");
  return {
    list: found.map((section) => ({ name: section.name, heading: section.heading, lineCount: section.lines.length })),
    names: unique(found.map((section) => section.name)),
    contentOf: (name) => sections.filter((section) => section.name === name).map((section) => section.lines.join("\n")).join("\n"),
    sectionAt: (index) => {
      for (const line of lineSections) if (index >= line.start && index <= line.end) return line.section;
      return "header";
    },
    headerText: sections[0].lines.join("\n"),
  };
}

export function detectContact(text) {
  const emails = unique(text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []);
  const phones = unique(
    (text.match(/(?<![A-Za-z0-9])\+?\d[\d\s().-]{7,18}\d(?!\d)/g) || [])
      .map((value) => value.trim())
      .filter((value) => {
        const digits = value.replace(/\D/g, "");
        if (digits.length < 10 || digits.length > 13) return false;
        // Exclude date ranges like 2019-2023 2024
        return !/^(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}/.test(value);
      }),
  );
  const linkedin = (text.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+/i) || [])[0] || "";
  const github = (text.match(/(?:https?:\/\/)?github\.com\/[A-Za-z0-9_-]+/i) || [])[0] || "";
  const portfolio = (text.match(/(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+\.(?:dev|me|io|site|vercel\.app|netlify\.app|github\.io|in|com)(?:\/[^\s]*)?/gi) || [])
    .find((url) => !/linkedin|github\.com|gmail|yahoo|outlook|hotmail/i.test(url)) || "";
  const location = (text.match(/\b(Bengaluru|Bangalore|Mumbai|Delhi|New Delhi|Noida|Gurugram|Gurgaon|Hyderabad|Chennai|Pune|Kolkata|Ahmedabad|Jaipur|Lucknow|Chandigarh|Indore|Bhopal|Kochi|Coimbatore|Nagpur|Bhubaneswar|Thiruvananthapuram|Visakhapatnam|Patna|Dehradun|Mysuru|Mysore|Surat|Vadodara|Ghaziabad|Faridabad|Remote)\b/i) || [])[0] || "";
  return { email: emails[0] || "", phone: phones[0] || "", linkedin, github, portfolio, location, emails, phones };
}

/* ── Dates & experience ───────────────────────────────────────────────────── */

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const MONTH_WORD = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE_TOKEN = `(?:${MONTH_WORD}\\.?\\s*,?\\s*'?\\d{2,4}|\\d{1,2}\\s*[/.-]\\s*(?:19|20)\\d{2}|(?:19|20)\\d{2})`;
const PRESENT_TOKEN = "(?:present|current|currently|now|till\\s+date|to\\s+date|ongoing|today|date)";
const RANGE_PATTERN = new RegExp(`(${DATE_TOKEN})\\s*(?:-|–|—|to|till|until)\\s*(${DATE_TOKEN}|${PRESENT_TOKEN})`, "gi");

function parseDateToken(token, now) {
  const value = token.trim().toLowerCase();
  if (new RegExp(`^${PRESENT_TOKEN}$`, "i").test(value)) return { months: now.getFullYear() * 12 + now.getMonth(), format: "present" };
  let match = value.match(new RegExp(`^(${MONTH_WORD})\\.?\\s*,?\\s*'?(\\d{2,4})$`, "i"));
  if (match) {
    const key = match[1].slice(0, match[1].startsWith("sept") ? 4 : 3);
    let year = Number(match[2]);
    if (year < 100) year += 2000;
    return { months: year * 12 + MONTHS[key], format: match[1].length > 4 ? "Month YYYY" : "Mon YYYY" };
  }
  match = value.match(/^(\d{1,2})\s*[/.-]\s*((?:19|20)\d{2})$/);
  if (match) {
    const month = Number(match[1]);
    if (month < 1 || month > 12) return null;
    return { months: Number(match[2]) * 12 + month - 1, format: match[1].length === 1 ? "M/YYYY" : "MM/YYYY" };
  }
  match = value.match(/^((?:19|20)\d{2})$/);
  if (match) return { months: Number(match[1]) * 12, format: "YYYY", yearOnly: true };
  return null;
}

/** Every date range in the text with the section it sits in. */
export function findDateRanges(text, sections, now = new Date()) {
  const ranges = [];
  RANGE_PATTERN.lastIndex = 0;
  for (const match of text.matchAll(RANGE_PATTERN)) {
    const start = parseDateToken(match[1], now);
    const end = parseDateToken(match[2], now);
    if (!start || !end) continue;
    let endMonths = end.months;
    // "2021 - 2023" means through the end of 2023.
    if (end.yearOnly) endMonths += 11;
    const nowMonths = now.getFullYear() * 12 + now.getMonth();
    if (endMonths > nowMonths) endMonths = Math.max(start.months, nowMonths);
    if (endMonths < start.months || endMonths - start.months > 12 * 45) continue;
    ranges.push({
      text: match[0],
      start: start.months,
      end: endMonths,
      section: sections.sectionAt(match.index),
      formats: [start.format, end.format].filter((format) => format !== "present"),
      current: end.format === "present",
    });
  }
  return ranges;
}

function mergedMonths(ranges) {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  let total = 0;
  let current = null;
  for (const range of sorted) {
    if (!current || range.start > current.end + 1) {
      if (current) total += current.end - current.start + 1;
      current = { ...range };
    } else {
      current.end = Math.max(current.end, range.end);
    }
  }
  if (current) total += current.end - current.start + 1;
  return total;
}

const EDUCATION_SECTIONS = new Set(["education"]);
const WORK_SECTIONS = new Set(["experience", "internships"]);

export function computeExperience(ranges) {
  const work = ranges.filter((range) => WORK_SECTIONS.has(range.section));
  // No experience heading detected: fall back to any range outside education/projects.
  const pool = work.length ? work : ranges.filter((range) => !EDUCATION_SECTIONS.has(range.section) && range.section !== "projects" && range.section !== "header");
  const fullTime = pool.filter((range) => range.section !== "internships");
  const months = mergedMonths(pool);
  return {
    months,
    years: round1(months / 12),
    fullTimeYears: round1(mergedMonths(fullTime) / 12),
    roleCount: pool.length,
    hasCurrentRole: pool.some((range) => range.current),
  };
}

/* ── Education ────────────────────────────────────────────────────────────── */

const DEGREE_LEVELS = [
  { level: 4, label: "PhD", pattern: /\b(ph\.?\s?d|doctorate|doctoral)\b/i },
  {
    level: 3,
    label: "Master's",
    pattern: /\b(m\.?\s?tech|m\.e\.|m\.?\s?sc|msc|m\.?\s?s\.(?=\s)|master'?s?|mca|mba|m\.?\s?com|pgdm|pgdba|post[-\s]?graduat\w*|m\.?\s?arch|m\.?\s?pharm|llm|m\.?a\.(?=\s|$))/i,
  },
  {
    level: 2,
    label: "Bachelor's",
    pattern: /\b(b\.?\s?tech|b\.e\.|b\.?\s?e(?=\s+(?:in|-)\b)|b\.?\s?sc|bsc|bachelor'?s?|bca|b\.?\s?com|bcom|bba|bms|b\.?\s?a\.(?=\s|$)|b\.?\s?arch|b\.?\s?pharm|mbbs|bds|llb|b\.?\s?ed|undergraduate degree|graduate degree|graduation|graduate in|any graduate)\b/i,
  },
  { level: 1, label: "Diploma / 12th", pattern: /\b(diploma|polytechnic|12th|hsc|higher secondary|intermediate|class xii)\b/i },
];

const FIELD_TERMS = [
  ["Computer Science", /\b(computer science|cse|computer engineering|computer applications|cs\b)/i],
  ["Information Technology", /\b(information technology|\bit\b(?= (?:engineering|branch|or)))/i],
  ["Electronics", /\b(electronics|ece|e&c|e&tc|electronics and communication)/i],
  ["Electrical", /\b(electrical|eee|electrical and electronics)/i],
  ["Mechanical", /\bmechanical\b/i],
  ["Civil", /\bcivil\b/i],
  ["Chemical", /\bchemical engineering\b/i],
  ["Data Science", /\b(data science|artificial intelligence|machine learning|ai\s*&\s*ml|ai\/ml)\b/i],
  ["Mathematics / Statistics", /\b(mathematics|maths|statistics|applied math)/i],
  ["Commerce / Finance", /\b(commerce|finance|accounting|chartered accountan|ca\b|cma|economics)/i],
  ["Business / Management", /\b(business administration|management|mba|bba|marketing)\b/i],
  ["Design", /\b(design|fine arts|communication design|nid|nift)\b/i],
  ["Life Sciences", /\b(biotechnology|biology|life sciences|microbiology|pharmacy|pharmaceutical|biochemistry)/i],
  ["Healthcare", /\b(nursing|medicine|mbbs|physiotherapy|public health)/i],
  ["Law", /\b(law|llb|legal studies)\b/i],
];

function detectDegreeLevel(text) {
  for (const degree of DEGREE_LEVELS) if (degree.pattern.test(text)) return { level: degree.level, label: degree.label };
  return { level: 0, label: "Not detected" };
}

function detectFields(text) {
  return FIELD_TERMS.filter(([, pattern]) => pattern.test(text)).map(([field]) => field);
}

function detectAcademicScores(text) {
  const cgpa = [];
  for (const match of text.matchAll(/(?:cgpa|cpi|gpa|sgpa)\s*(?:of|:|-|–)?\s*(\d{1,2}(?:\.\d{1,2})?)(?:\s*\/\s*(10|4))?|(\d{1,2}(?:\.\d{1,2})?)\s*(?:\/\s*(10|4))\s*(?:cgpa|cpi|gpa)?|(\d(?:\.\d{1,2})?)\s*(?:cgpa|cpi|gpa)/gi)) {
    const value = Number(match[1] || match[3] || match[5]);
    const scale = Number(match[2] || match[4] || 10);
    if (Number.isFinite(value) && value > 0 && value <= scale) cgpa.push(scale === 4 ? round1((value / 4) * 10) : value);
  }
  const percent = [];
  for (const match of text.matchAll(/(\d{2}(?:\.\d{1,2})?)\s*%/g)) {
    const value = Number(match[1]);
    if (value >= 35 && value <= 100) percent.push(value);
  }
  return { cgpa: cgpa.length ? Math.max(...cgpa) : null, percent: percent.length ? Math.min(...percent) : null };
}

function detectGraduationYear(educationText, fullText) {
  const source = educationText || fullText;
  const expected = source.match(/(?:expected|graduating|passing out|pass out|batch of|class of)\D{0,12}((?:19|20)\d{2})/i);
  if (expected) return Number(expected[1]);
  const years = (source.match(/\b(19|20)\d{2}\b/g) || []).map(Number).filter((year) => year >= 1980 && year <= new Date().getFullYear() + 6);
  return years.length ? Math.max(...years) : null;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Job-description parsing
 * ──────────────────────────────────────────────────────────────────────────── */

const JD_SECTION_RULES = [
  { tier: "ignore", pattern: /^(about (us|the company|the team|company|our company)|who we are|our (story|mission|culture)|benefits|perks|what we offer|why (join|work)|compensation|salary|ctc|equal opportunity|eeo|diversity|how to apply|application process|location|work mode|company overview|life at)/i },
  { tier: "preferred", pattern: /^(preferred|nice[\s-]to[\s-]have|good[\s-]to[\s-]have|bonus( points)?|plus|desirable|additional (skills|qualifications)|preferred (skills|qualifications)|it would be great)/i },
  { tier: "required", pattern: /^(requirements?|required|qualifications?|basic qualifications|minimum qualifications|must[\s-]have|mandatory|eligibility|eligibility criteria|skills( required)?|key skills|technical skills|desired (candidate )?profile|candidate profile|who you are|what you('ll)? (need|bring)|what we('re| are) looking for|you (should|will) have|skills & experience|skills and experience|experience required|education)/i },
  { tier: "responsibility", pattern: /^(responsibilities|key responsibilities|roles? (and|&) responsibilities|job responsibilities|what you('ll)? do|the role|role overview|job description|duties|your (day|role)|in this role|day[\s-]to[\s-]day|key result areas|kras?|job summary|position summary|overview)/i },
];

const TIER_WEIGHT = { required: 3, responsibility: 2, general: 2, preferred: 1, ignore: 0.25 };

function classifyJdLines(jd) {
  const lines = jd.split("\n");
  const out = [];
  let tier = "general";
  let offset = 0;
  for (const raw of lines) {
    const line = raw.trim();
    const cleaned = line.replace(/^[\s#>*•◦▪‣·∙-]+/, "").replace(/[*_`]/g, "").trim();
    const isHeading = cleaned.length > 0 && cleaned.length <= 60 && (/[:：]$/.test(cleaned) || !/[.]$/.test(cleaned)) && cleaned.split(/\s+/).length <= 8;
    let lineTier = tier;
    if (isHeading) {
      const rule = JD_SECTION_RULES.find(({ pattern }) => pattern.test(cleaned.replace(/[:：]$/, "")));
      if (rule) {
        tier = rule.tier;
        lineTier = rule.tier;
      }
    }
    // Line-level signals override the section ("…is a plus", "must have …").
    if (/\b(nice[\s-]to[\s-]have|good[\s-]to[\s-]have|is a plus|are a plus|would be a plus|bonus|preferred|preferably|desirable|added advantage|advantageous)\b/i.test(line)) lineTier = "preferred";
    else if (/\b(must|mandatory|required|essential|minimum|at least|strong (knowledge|proficiency|experience)|proficien(t|cy) in|hands[\s-]on)\b/i.test(line) && lineTier !== "ignore") lineTier = "required";
    out.push({ start: offset, end: offset + raw.length, tier: lineTier, text: line, education: EDUCATION_LINE.test(line) });
    offset += raw.length + 1;
  }
  return out;
}

/** Degree / eligibility lines: their words describe qualifications, not searchable skills. */
const EDUCATION_LINE = /\b(degree|graduat\w*|bachelor'?s?|master'?s?|b\.?\s?tech|b\.e\.|m\.?\s?tech|bca|mca|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|mba|bba|ph\.?d|diploma|cgpa|cpi|percentage|batch|pass[\s-]?outs?|qualification|backlogs?)\b/i;
const FIELD_OF_STUDY_SKILLS = new Set(["Statistics", "Accounting", "Nursing", "Microbiology", "Molecular Biology", "Research", "Teaching", "Graphic Design", "Marketing", "Digital Marketing", "Business Analysis", "Artificial Intelligence", "Machine Learning", "Data Analysis", "Cybersecurity", "IoT", "VLSI", "Embedded Systems", "Power Systems"]);

function lineAt(lines, index) {
  for (const line of lines) if (index >= line.start && index <= line.end) return line;
  return null;
}

function tierAt(lines, index) {
  return lineAt(lines, index)?.tier || "general";
}

const SENIORITY_WORDS = /\b(senior|sr\.?|junior|jr\.?|lead|principal|staff|associate|assistant|trainee|intern(ship)?|fresher|graduate|entry[\s-]level|i{1,3}|iv|level\s*\d|head|chief|apprentice)\b/gi;

const INDIAN_PLACES = "bengaluru|bangalore|mumbai|delhi|new delhi|delhi ncr|ncr|noida|greater noida|gurugram|gurgaon|hyderabad|chennai|pune|kolkata|ahmedabad|jaipur|lucknow|chandigarh|indore|bhopal|kochi|coimbatore|nagpur|bhubaneswar|thiruvananthapuram|trivandrum|visakhapatnam|patna|dehradun|mysuru|mysore|surat|vadodara|ghaziabad|faridabad|mohali|india|karnataka|maharashtra|tamil nadu|telangana|uttar pradesh|west bengal|gujarat|rajasthan|kerala|haryana|punjab";
// Trailing title parts that describe the posting, not the role.
const TITLE_QUALIFIER = new RegExp(`^(freshers?|fresh graduates?|entry[\\s-]level|interns?(hip)?|remote|hybrid|on[\\s-]?site|wfh|work from home|full[\\s-]?time|part[\\s-]?time|contract(ual)?|permanent|immediate joiners?|urgent|(20\\d{2}\\s*)?batch|\\d[^a-z]*(years?|yrs?|lpa)?|(${INDIAN_PLACES})(\\s*,\\s*(${INDIAN_PLACES}))*)$`, "i");

/** "Software Developer - Fresher (0-1 years) | Bengaluru" → "Software Developer". */
export function cleanJobTitle(raw) {
  let title = String(raw || "").split(/\s+[|•·]\s+|\s*\|\s*/)[0];
  title = title.replace(/\s*[([][^)\]]*[)\]]/g, " ").replace(/\s+/g, " ").trim();
  // Drop trailing " - qualifier" parts (fresher, remote, city, years, batch); keep specialisations ("- Backend", "- Payments").
  let parts = title.split(/\s+[-–—]\s+/);
  while (parts.length > 1 && TITLE_QUALIFIER.test(parts[parts.length - 1].trim())) parts = parts.slice(0, -1);
  return parts.join(" - ").replace(/[,:;\s-]+$/, "").trim();
}

function extractJobTitle(jd, explicitTitle) {
  if (explicitTitle && explicitTitle.trim()) return explicitTitle.trim();
  return cleanJobTitle(detectJobTitle(jd));
}

function detectJobTitle(jd) {
  const labelled = jd.match(/^\s*(?:job\s*title|position|role|designation|title|job\s*role|opening)\s*[:\-–]\s*(.{3,80})$/im);
  if (labelled) return labelled[1].replace(/\s*[|(].*$/, "").trim();
  const hiring = jd.match(/\b(?:hiring|looking for|seeking|recruiting)\s+(?:an?\s+)?(?:talented\s+|passionate\s+|motivated\s+|experienced\s+|skilled\s+)?([A-Z][A-Za-z/&+.#-]*(?:\s+[A-Z/&][A-Za-z/&+.#-]*){0,5})/);
  const firstLine = jd.split("\n").map((line) => line.trim()).find(Boolean) || "";
  if (firstLine && firstLine.length <= 70 && firstLine.split(/\s+/).length <= 8 && !/[.!?]$/.test(firstLine) && !JD_SECTION_RULES.some(({ pattern }) => pattern.test(firstLine))) {
    return firstLine.replace(/^(job\s*(title|description)\s*[:\-–]\s*)/i, "").replace(/\s*[|–-]\s*(remote|hybrid|onsite|[A-Z][a-z]+,?\s*India).*$/i, "").trim();
  }
  if (hiring) return hiring[1].trim();
  return "";
}

function coreTitle(title) {
  return title.replace(SENIORITY_WORDS, " ").replace(/[()[\],]/g, " ").replace(/\s+/g, " ").trim();
}

function extractRequiredYears(jd) {
  const text = jd.toLowerCase();
  const fresher = /\b(freshers?|fresh graduates?|entry[\s-]level|0\s*[-–to]+\s*[12]\s*(years?|yrs?)|no experience required|recent graduates?|campus hiring|graduate trainee)\b/.test(text);
  const mins = [];
  const consumed = [];
  const patterns = [
    /(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:-|–|to)\s*(\d{1,2})\s*(?:years?|yrs?)/g,
    /(?:minimum|min\.?|at\s+least|atleast)\s*(?:of\s*)?(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)/g,
    /(\d{1,2}(?:\.\d)?)\s*\+\s*(?:years?|yrs?)/g,
    /(\d{1,2}(?:\.\d)?)\s*(?:years?|yrs?)\s*(?:of\s+)?(?:\w+\s+){0,3}(?:experience|exp\b)/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      // "0-2 years of experience": the range already gave the minimum (0); the "2 years…" inside it is not a second requirement.
      const end = match.index + match[0].length;
      if (consumed.some(([start, stop]) => match.index < stop && end > start)) continue;
      consumed.push([match.index, end]);
      const value = Number(match[1]);
      // Ignore "5 years" inside company boilerplate like "founded 25 years ago".
      const context = text.slice(Math.max(0, match.index - 40), match.index + match[0].length + 40);
      if (/\b(founded|ago|old|anniversary|history|legacy|warranty)\b/.test(context)) continue;
      if (Number.isFinite(value) && value <= 25) mins.push(value);
    }
  }
  if (!mins.length) return { minYears: fresher ? 0 : null, fresherFriendly: fresher };
  // The overall bar is the highest minimum stated ("3+ years overall, 1+ with AWS").
  return { minYears: Math.max(...mins), fresherFriendly: fresher || Math.max(...mins) <= 1 };
}

function extractEducationRequirement(jd) {
  const lines = jd.split("\n").filter((line) => /\b(degree|graduat|bachelor|master|b\.?\s?tech|b\.?e\b|m\.?\s?tech|mca|bca|mba|ph\.?d|diploma|qualification|education|b\.?\s?sc|b\.?\s?com|bba|cgpa|percentage)\b/i.test(line));
  const text = lines.join("\n");
  const degree = detectDegreeLevel(text);
  const fields = detectFields(text);
  const preferredOnly = degree.level > 0 && lines.every((line) => /\b(preferred|plus|nice to have|good to have|desirable)\b/i.test(line));
  const cgpa = text.match(/(?:cgpa|cpi|gpa)\s*(?:of\s*)?(?:>=?|≥|above|minimum|min\.?|at\s+least)?\s*(\d(?:\.\d{1,2})?)|(\d(?:\.\d{1,2})?)\s*\+?\s*(?:cgpa|cpi|gpa)/i);
  const percent = jd.match(/(\d{2})\s*%\s*(?:or above|and above|above|throughout|aggregate|marks|in (?:10th|12th|graduation|all))/i) || jd.match(/(?:minimum|min\.?|at\s+least|above)\s*(\d{2})\s*%/i);
  const batch = unique([...jd.matchAll(/\b(20\d{2})\s*(?:\/|,|&|and|or)?\s*(?:(20\d{2})\s*)?(?:batch|pass[\s-]?outs?|passing|graduates?)\b|\b(?:batch|pass[\s-]?out|passing year|graduating in|graduation year)\s*(?:of|:)?\s*(20\d{2})(?:\s*(?:\/|,|&|and|or)\s*(20\d{2}))?/gi)]
    .flatMap((match) => [match[1], match[2], match[3], match[4]])
    .filter(Boolean)
    .map(Number));
  const noBacklogs = /\bno (active |current |standing )?backlogs?\b/i.test(jd);
  return {
    level: degree.level,
    levelLabel: degree.level ? degree.label : "",
    preferredOnly,
    fields,
    relatedFieldOk: /\b(related|equivalent|relevant|any)\b/i.test(text),
    minCgpa: cgpa ? Number(cgpa[1] || cgpa[2]) : null,
    minPercent: percent ? Number(percent[1]) : null,
    batchYears: batch,
    noBacklogs,
  };
}

const CERTIFICATION_PATTERN = /\b(aws certified[\w\s-]{0,40}|azure (?:fundamentals|administrator|developer|solutions architect)[\w\s-]{0,20}|az-\d{3}|google cloud (?:certified|professional)[\w\s-]{0,30}|pmp|capm|prince2|csm|certified scrum master|cfa(?: level [i1-3]+)?|frm|chartered accountant|\bca\b(?= (?:inter|final|qualified))|cma|acca|cpa|cissp|ceh|comptia (?:security\+|network\+|a\+)|ccna|ccnp|oscp|itil|six sigma (?:green|black|yellow) belt|lean six sigma|google (?:data analytics|ux design|project management) (?:professional )?certificate|tableau (?:desktop )?specialist|microsoft certified[\w\s:-]{0,40}|pl-300|da-100|salesforce certified[\w\s-]{0,30}|nism|ncfm|iso 27001 lead (?:auditor|implementer))\b/gi;

/* ── Generic (non-taxonomy) keywords ──────────────────────────────────────── */

const STOPWORDS = new Set(`a about above across after again against all almost also always am among an and any are around as at be because been before being below between both but by can could did do does doing done down during each either else ensure etc even ever every few for from further get gets getting give given go going good great had has have having he her here hers him his how however i if in into is it its itself just keep know known like likely made make makes making many may me might more most much must my need needs new no nor not now of off often on once one only or other others our ours out over own part per please plus provide provides providing put rather really related role roles same say see seek seeking shall she should since so some such take than that the their them then there these they thing things this those through thus to too toward under until up upon us use used uses using various very via want was way we well were what when where whether which while who whom whose why will with within without work works working would yet you your yours able ability abilities across additional apply applicant applicants based benefit benefits best candidate candidates company companies day days deliver drive excellent experience experienced exposure familiarity familiar field good great hire hiring ideal identify ideally including include includes join job jobs knowledge level looking member members minimum must opportunity opportunities organization organisation position positions preferred qualification qualifications required requirement requirements responsibilities responsibility responsible right salary skill skills strong successful support team teams understanding year years month months time full part plus least etc high highly key level levels new world class environment fast paced dynamic passionate motivated self driven individual individuals people person growth culture mission vision values office offices location locations hybrid remote onsite india indian bangalore bengaluru mumbai delhi noida gurugram gurgaon hyderabad chennai pune kolkata ctc lpa lakhs lakh per annum package immediate joiners joiner notice period equal employer employment gender regardless race religion caste disability status preferably preferable desired desirable mandatory essential nice bonus advantage well-versed proven track record demonstrated hands-on handson solid sound basic good-to-have must-have application applications web development code coding codes clients client service services solution solutions product products project projects system systems tool tools feature features platform platforms user users business businesses process processes quality performance attitude career careers candidate's employee employees technology technologies technical function functions area areas domain domains task tasks stack activities activity insight insights result results`.split(/\s+/));

const GENERIC_VERBS = /^(build|building|built|create|creating|develop|developing|design|designing|manage|managing|work|working|collaborate|collaborating|maintain|maintaining|implement|implementing|write|writing|support|supporting|participate|participating|assist|assisting|help|helping|lead|leading|drive|driving|own|owning|perform|performing|handle|handling|ensure|ensuring|deliver|delivering|provide|providing|understand|understanding|learn|learning|analyze|analyse|analyzing|analysing|identify|identifying|improve|improving|coordinate|coordinating|prepare|preparing|review|reviewing|translate|translating|define|defining|communicate|communicating)$/;

function stem(word) {
  let value = word.toLowerCase().replace(/[^a-z0-9+#]/g, "");
  if (value.length > 5 && value.endsWith("ies")) value = `${value.slice(0, -3)}y`;
  else if (value.length > 5 && value.endsWith("ing")) value = value.slice(0, -3);
  else if (value.length > 4 && value.endsWith("ed")) value = value.slice(0, -2);
  else if (value.length > 3 && value.endsWith("s") && !/(ss|us|is)$/.test(value)) value = value.slice(0, -1);
  return value;
}

function stemTokens(text) {
  return (text.match(/[A-Za-z][A-Za-z0-9+#.-]*/g) || []).map((token) => token.replace(/[.-]+$/, "")).filter(Boolean);
}

/**
 * Domain terms the taxonomy does not know: acronyms, CamelCase product names,
 * and nouns/phrases the JD repeats outside its boilerplate.
 */
function extractOtherKeywords(jd, jdLines, knownSpans) {
  const counts = new Map();
  const add = (display, key, tier, by) => {
    if (!key || key.length < 2) return;
    const entry = counts.get(key) || { term: display, key, weight: 0, count: 0, tiers: new Set() };
    entry.weight += TIER_WEIGHT[tier] * by;
    entry.count += 1;
    entry.tiers.add(tier);
    counts.set(key, entry);
  };
  const isKnown = (index, length) => knownSpans.some(([start, end]) => index < end && index + length > start);

  for (const line of jdLines) {
    if (line.tier === "ignore" || line.education) continue;
    const tokens = [...line.text.matchAll(/[A-Za-z][A-Za-z0-9+#&./-]*[A-Za-z0-9+#]|[A-Za-z]{2,}/g)];
    const lineOffset = line.start + (line.text.length ? 0 : 0);
    tokens.forEach((match, position) => {
      const raw = match[0];
      const absolute = lineOffset + match.index;
      if (isKnown(absolute, raw.length)) return;
      const lower = raw.toLowerCase();
      const isAcronym = /^[A-Z][A-Z0-9&]{1,6}s?$/.test(raw) && !/^(I|A|OR|AND|THE|WE|US|USA|UK|IT|HR|OK|AM|PM|NA|EEO|CTC|LPA|JD|FAQ|ASAP|TBD|NOTE|ALL|ANY)$/.test(raw);
      const isCamel = /^[A-Z][a-z]+[A-Z][A-Za-z]+$/.test(raw) || /^[a-z]+[A-Z][A-Za-z]+$/.test(raw);
      if (isAcronym || isCamel) {
        add(raw, raw.toLowerCase(), line.tier, 2);
        return;
      }
      if (STOPWORDS.has(lower) || lower.length < 4 || GENERIC_VERBS.test(lower) || /^\d/.test(lower)) return;
      add(lower, stem(lower), line.tier, 1);
      const next = tokens[position + 1]?.[0];
      if (next) {
        const nextLower = next.toLowerCase();
        if (!STOPWORDS.has(nextLower) && nextLower.length >= 3 && !GENERIC_VERBS.test(nextLower) && !isKnown(lineOffset + tokens[position + 1].index, next.length)) {
          add(`${lower} ${nextLower}`, `${stem(lower)} ${stem(nextLower)}`, line.tier, 1.5);
        }
      }
    });
  }

  const entries = [...counts.values()].filter((entry) => {
    const isPhrase = entry.key.includes(" ");
    const isAcronymLike = entry.term !== entry.term.toLowerCase();
    if (isAcronymLike) return true;
    return isPhrase ? entry.count >= 2 : entry.count >= 3;
  });
  // A single word that only appears inside a kept phrase is noise.
  const phrases = entries.filter((entry) => entry.key.includes(" "));
  return entries
    .filter((entry) => entry.key.includes(" ") || !phrases.some((phrase) => phrase.key.split(" ").includes(entry.key) && phrase.count >= entry.count - 1))
    .map((entry) => ({
      term: entry.term,
      key: entry.key,
      weight: round1(entry.weight),
      jdCount: entry.count,
      tier: entry.tiers.has("required") ? "required" : entry.tiers.has("preferred") && entry.tiers.size === 1 ? "preferred" : "important",
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 15);
}

/** Does the resume contain a generic keyword (by stem, phrase-aware)? */
function resumeHasOther(resumeStems, resumeStemPairs, resumeLower, keyword) {
  if (keyword.key.includes(" ")) return resumeStemPairs.has(keyword.key) || resumeLower.includes(keyword.term.toLowerCase());
  return resumeStems.has(keyword.key) || new RegExp(`(?<![a-z0-9])${escapeRegExp(keyword.term.toLowerCase())}(?![a-z0-9])`).test(resumeLower);
}

/**
 * Parse a job description into the requirements an ATS search would use.
 * Exposed separately so a UI can show "what this JD is asking for" before
 * a resume is uploaded.
 */
export function parseJobDescription(jobDescription, options = {}) {
  const jd = normalizeText(jobDescription);
  const taxonomy = getCompiledTaxonomy(options.extraSkills);
  const jdLines = classifyJdLines(jd);
  const knownSpans = [];
  const skills = [];
  for (const skill of taxonomy) {
    // "B.Tech in Computer Science, Statistics or related" names a degree field, not a skill to search for.
    const hits = findSkill(skill, jd).filter((hit) => !(FIELD_OF_STUDY_SKILLS.has(skill.name) && lineAt(jdLines, hit.index)?.education));
    if (!hits.length) continue;
    let weight = 0;
    const tiers = new Set();
    for (const hit of hits) {
      const tier = tierAt(jdLines, hit.index);
      tiers.add(tier);
      weight += TIER_WEIGHT[tier];
      knownSpans.push([hit.index, hit.index + hit.text.length]);
    }
    // Diminishing returns on repetition, but repetition still signals importance.
    const tier = tiers.has("required") ? "required" : [...tiers].every((value) => value === "preferred") ? "preferred" : [...tiers].every((value) => value === "ignore") ? "mention" : "important";
    if (tier === "mention") continue;
    skills.push({
      id: skill.id,
      term: skill.name,
      jdSpelling: hits[0].text,
      category: skill.category,
      group: skill.group,
      soft: skill.soft,
      tier,
      jdCount: hits.length,
      // Repetition signals importance, with diminishing returns.
      weight: round1((tier === "required" ? 1.5 : tier === "preferred" ? 0.6 : 1) * (1 + Math.log2(hits.length))),
    });
  }
  const hardSkills = skills.filter((skill) => !skill.soft).sort((a, b) => b.weight - a.weight);
  const softSkills = skills.filter((skill) => skill.soft).sort((a, b) => b.weight - a.weight);
  const otherKeywords = extractOtherKeywords(jd, jdLines, knownSpans);
  const title = extractJobTitle(jd, options.jobTitle);
  const certifications = unique((jd.match(CERTIFICATION_PATTERN) || []).map((value) => value.trim().replace(/\s+/g, " ")));
  return {
    text: jd,
    title,
    coreTitle: coreTitle(title),
    ...extractRequiredYears(jd),
    education: extractEducationRequirement(jd),
    certifications,
    hardSkills,
    softSkills,
    otherKeywords,
    wordCount: jd.split(/\s+/).filter(Boolean).length,
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * Content-quality analysis
 * ──────────────────────────────────────────────────────────────────────────── */

const ACTION_VERBS = new Set(`accelerated achieved acquired adapted administered advised analysed analyzed architected arranged assembled assessed audited authored automated balanced boosted briefed budgeted built calculated campaigned captured catalogued championed clarified coached collaborated collected combined compiled completed composed computed conceived conceptualized conducted configured consolidated constructed consulted contributed controlled converted coordinated created cultivated curated customized cut debugged decreased defined delegated delivered demonstrated deployed designed detected determined developed devised diagnosed directed discovered documented doubled drafted drove earned edited eliminated enabled engineered enhanced established evaluated examined executed expanded expedited facilitated finalized fixed forecasted formulated founded generated grew guided halved handled headed identified implemented improved increased influenced initiated innovated inspected installed instituted instructed integrated interviewed introduced invented investigated launched led lowered maintained managed mapped marketed maximized measured mentored merged migrated minimized modeled modelled modernized monitored motivated negotiated operated optimised optimized orchestrated organised organized originated outperformed overhauled oversaw partnered performed persuaded piloted pioneered planned prepared presented prioritized processed produced programmed promoted proposed prototyped published raised ran rebuilt reconciled recruited redesigned reduced refactored refined reorganized replaced reported researched resolved restructured revamped reviewed revised scaled scheduled screened secured simplified solved spearheaded standardized steered streamlined strengthened structured supervised surpassed surveyed synthesized taught tested tracked trained transformed translated tripled troubleshot tuned upgraded utilized validated visualized won wrote`.split(/\s+/));

const WEAK_PHRASES = [
  [/\bresponsible for\b/gi, "responsible for"],
  [/\bduties (?:included|include)\b/gi, "duties included"],
  [/\bworked on\b/gi, "worked on"],
  [/\bhelped (?:with|in|to)\b/gi, "helped with"],
  [/\bassisted (?:with|in)\b/gi, "assisted with"],
  [/\binvolved in\b/gi, "involved in"],
  [/\bparticipated in\b/gi, "participated in"],
  [/\btasked with\b/gi, "tasked with"],
  [/\bhandled various\b/gi, "handled various"],
];

const CLICHES = /\b(hard[\s-]?working|go[\s-]getter|team player|synergy|think outside the box|results[\s-]driven|detail[\s-]oriented|self[\s-]motivated|dynamic individual|passionate about|highly motivated|quick learner|best of breed|seeking a challenging|to work in a challenging|esteemed organi[sz]ation|bright future|growth of the organi[sz]ation)\b/gi;

const BULLET_PREFIX = /^\s*(?:[•◦▪▫‣⁃∙·∗*●○■□➢➤►▶✓✔-]|\d{1,2}[.)])\s+/;
const METRIC = /(\d+(?:\.\d+)?\s?(?:%|percent|x\b|k\b|m\b|cr\b|crore|lakh|lpa|\+)|[$₹€£]\s?\d|\b\d{2,}(?:,\d{3})*\s+(?:users?|customers?|clients?|students?|people|members?|records?|rows|transactions?|requests?|orders?|downloads?|leads?|tickets?|projects?|hours?|days?|weeks?|ms|seconds?|minutes?)|\btop\s+\d+|\b(?:rank(?:ed)?|ranked)\s+\d+|\b\d+(?:st|nd|rd|th)\s+(?:place|rank|position))/i;

function analyzeBullets(text, sections) {
  const lines = text.split("\n");
  const bullets = [];
  let offset = 0;
  for (const line of lines) {
    const section = sections.sectionAt(offset);
    const isBullet = BULLET_PREFIX.test(line);
    const inBodySection = ["experience", "internships", "projects", "leadership", "achievements"].includes(section);
    // Unbulleted sentences inside experience/projects are bullets in all but formatting.
    if (isBullet || (inBodySection && line.trim().split(/\s+/).length >= 6 && !RANGE_PATTERN.test(line))) {
      const content = line.replace(BULLET_PREFIX, "").trim();
      if (content) bullets.push({ text: content, section, explicit: isBullet });
    }
    RANGE_PATTERN.lastIndex = 0;
    offset += line.length + 1;
  }
  const analysed = bullets.map((bullet) => {
    const firstWord = (bullet.text.match(/^[A-Za-z]+/) || [""])[0].toLowerCase();
    return {
      ...bullet,
      words: bullet.text.split(/\s+/).length,
      actionVerb: ACTION_VERBS.has(firstWord) ? firstWord : "",
      metric: METRIC.test(bullet.text),
    };
  });
  const verbCounts = new Map();
  for (const bullet of analysed) if (bullet.actionVerb) verbCounts.set(bullet.actionVerb, (verbCounts.get(bullet.actionVerb) || 0) + 1);
  return {
    bullets: analysed,
    explicitCount: analysed.filter((bullet) => bullet.explicit).length,
    actionCount: analysed.filter((bullet) => bullet.actionVerb).length,
    metricCount: analysed.filter((bullet) => bullet.metric).length,
    longBullets: analysed.filter((bullet) => bullet.words > 40),
    repeatedVerbs: [...verbCounts.entries()].filter(([, count]) => count >= 3).map(([verb, count]) => ({ verb, count })),
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * Checks
 * ──────────────────────────────────────────────────────────────────────────── */

function makeCheck(group, id, status, label, detail, fix = "") {
  return { group, id, status, label, detail, fix };
}

function parseChecks({ text, meta, sections, contact, dateRanges }) {
  const checks = [];
  const kind = meta.kind || "text";
  if (meta.requiresOcr || text.replace(/\s/g, "").length < 200) {
    checks.push(makeCheck("parse", "text-layer", "fail", "Little or no readable text", "The file yields almost no selectable text. An ATS sees a near-blank resume.", "Export a text-based PDF or DOCX from Word/Google Docs — not a scan, photo or image export."));
  } else if (kind === "pdf") {
    checks.push(makeCheck("parse", "text-layer", "pass", "Readable PDF text layer", "Text extracted cleanly from the PDF."));
  } else if (kind === "docx") {
    checks.push(makeCheck("parse", "text-layer", "pass", "DOCX is machine-readable", "Word documents are the most widely parsed format."));
  } else if (kind === "doc") {
    checks.push(makeCheck("parse", "text-layer", "warn", "Legacy .doc format", "Old .doc files parse less reliably than .docx or PDF.", "Save as .docx or export a PDF."));
  }

  if (meta.multiColumn) {
    checks.push(makeCheck("parse", "columns", "warn", "Multi-column layout detected", "Side-by-side columns can be read across the page, mixing your skills into your job history.", "Use a single-column layout, or keep the sidebar to contact details only."));
  }
  if (meta.hasTables) {
    checks.push(makeCheck("parse", "tables", "warn", "Tables detected", "Content in table cells is skipped or scrambled by several parsers.", "Move experience and skills out of tables into plain lines."));
  }
  if (meta.hasImages) {
    checks.push(makeCheck("parse", "images", "warn", "Images or photo embedded", "Images are ignored by an ATS; text inside images is lost entirely.", "Remove the photo and any skill bars or icons; Indian and global ATS do not need a photo."));
  }
  if (meta.headerFooterText) {
    checks.push(makeCheck("parse", "header-footer", "warn", "Content in page header/footer", "Many parsers skip header and footer regions, so contact details there can vanish.", "Move your name, email and phone into the main body at the top of page 1."));
  }

  const icons = (text.match(/[-☀-➿\u{1F300}-\u{1FAFF}]/gu) || []).length;
  if (icons >= 3) checks.push(makeCheck("parse", "icons", "warn", "Icons / special glyphs in text", `${icons} icon or emoji characters were extracted. They often turn into "?" or garbage and can break the field next to them.`, "Replace icons with plain labels (Email:, Phone:, LinkedIn:)."));
  const spaced = text.match(/\b(?:[A-Z] ){4,}[A-Z]\b/g);
  if (spaced) checks.push(makeCheck("parse", "letter-spacing", "warn", "Letter-spaced headings", `Text like "${spaced[0]}" is read as separate letters, so the heading is not recognised.`, "Use normal letter spacing for headings."));

  const formats = unique(dateRanges.flatMap((range) => range.formats).filter((format) => format !== "YYYY"));
  if (dateRanges.length === 0) {
    checks.push(makeCheck("parse", "dates", "warn", "No date ranges found", "Without date ranges a parser cannot calculate your experience or place roles on a timeline.", 'Add dates to every role and degree, e.g. "06/2024 – 08/2024" or "Jun 2024 – Aug 2024".'));
  } else if (formats.length > 1 || formats.includes("M/YYYY")) {
    checks.push(makeCheck("parse", "dates", "warn", "Inconsistent date formats", `Found ${formats.join(", ")}. Mixed formats are a common cause of mis-parsed experience.`, 'Pick one format (MM/YYYY or "Mon YYYY") and use it everywhere, with a leading zero on single-digit months.'));
  } else {
    checks.push(makeCheck("parse", "dates", "pass", "Consistent, parseable dates", `${dateRanges.length} date range${dateRanges.length === 1 ? "" : "s"} in a single format.`));
  }

  // Contact
  if (contact.email && contact.phone) checks.push(makeCheck("contact", "contact", "pass", "Email and phone found", "Both are machine-readable in the body text."));
  else checks.push(makeCheck("contact", "contact", contact.email || contact.phone ? "warn" : "fail", contact.email || contact.phone ? `${contact.email ? "Phone" : "Email"} not found` : "No email or phone found", "Recruiters cannot contact you if the parser does not find these.", "Put email and a 10-digit mobile number (with +91) as plain text under your name."));
  if (contact.email && /\b(cool|cute|rockstar|king|queen|angel|dude|sexy|baby|love|420|69)\b/i.test(contact.email)) {
    checks.push(makeCheck("contact", "email-professional", "warn", "Unprofessional email address", `"${contact.email}" may be judged by the recruiter.`, "Use firstname.lastname@gmail.com or similar."));
  }
  checks.push(contact.linkedin
    ? makeCheck("contact", "linkedin", "pass", "LinkedIn URL present", "Recruiters usually check LinkedIn right after the ATS ranking.")
    : makeCheck("contact", "linkedin", "warn", "No LinkedIn URL", "Most recruiters open the LinkedIn profile of shortlisted candidates.", "Add linkedin.com/in/your-name as plain text."));

  // Sections
  const core = [
    ["experience", "Experience (or Internships)", sections.names.includes("experience") || sections.names.includes("internships")],
    ["education", "Education", sections.names.includes("education")],
    ["skills", "Skills", sections.names.includes("skills")],
  ];
  const missingCore = core.filter(([, , present]) => !present).map(([, label]) => label);
  checks.push(missingCore.length
    ? makeCheck("sections", "core-sections", missingCore.length > 1 ? "fail" : "warn", `Missing standard heading${missingCore.length > 1 ? "s" : ""}: ${missingCore.join(", ")}`, "ATS parsers map content to fields using standard headings. Creative titles (\"My Journey\", \"What I Know\") are not recognised.", `Add plain headings: ${missingCore.join(", ")}.`)
    : makeCheck("sections", "core-sections", "pass", "Standard section headings found", "Experience/Internships, Education and Skills were all recognised."));
  if (!sections.names.includes("summary")) {
    checks.push(makeCheck("sections", "summary", "warn", "No summary / profile section", "A 2–3 line summary is the best place to put the exact job title and your top matching skills.", "Add a Summary under your contact details."));
  }
  if (!sections.names.includes("projects") && !sections.names.includes("experience")) {
    checks.push(makeCheck("sections", "projects", "warn", "No projects section", "For freshers, projects are the main evidence that you can use the required skills.", "Add 2–3 projects with the tech stack and a measurable result."));
  }
  return checks;
}

function contentChecks({ text, meta, bulletInfo, wordCount, experienceYears, sections }) {
  const checks = [];
  const { bullets, actionCount, metricCount, longBullets, repeatedVerbs } = bulletInfo;
  const bodyBullets = bullets.length;

  if (bodyBullets === 0) checks.push(makeCheck("content", "bullets", "fail", "No bullet points", "Dense paragraphs are skipped by recruiters and give the parser no structure.", "Write 3–5 bullets per role or project."));
  else if (bodyBullets < 5) checks.push(makeCheck("content", "bullets", "warn", `Only ${bodyBullets} bullet points`, "There is little evidence of what you actually did.", "Aim for 3–5 bullets per role/project."));
  else checks.push(makeCheck("content", "bullets", "pass", `${bodyBullets} achievement bullets`, "Enough scannable evidence."));

  if (bodyBullets) {
    const ratio = actionCount / bodyBullets;
    checks.push(ratio >= 0.6
      ? makeCheck("content", "action-verbs", "pass", "Bullets start with action verbs", `${actionCount} of ${bodyBullets} bullets open with a strong verb.`)
      : makeCheck("content", "action-verbs", ratio >= 0.3 ? "warn" : "fail", "Few bullets start with action verbs", `${actionCount} of ${bodyBullets} bullets open with a strong verb.`, "Start each bullet with a past-tense verb: Built, Automated, Reduced, Led, Analysed."));
    const metricRatio = metricCount / bodyBullets;
    checks.push(metricRatio >= 0.3
      ? makeCheck("content", "metrics", "pass", "Quantified results", `${metricCount} bullets contain a number, %, ₹ amount or scale.`)
      : makeCheck("content", "metrics", metricCount ? "warn" : "fail", metricCount ? "Few quantified results" : "No quantified results", `${metricCount} of ${bodyBullets} bullets contain a measurable result.`, 'Add real numbers: "cut load time by 40%", "served 2,000+ users", "ranked top 5 of 120 teams".'));
  }
  if (longBullets.length) checks.push(makeCheck("content", "long-bullets", "warn", `${longBullets.length} overly long bullet${longBullets.length > 1 ? "s" : ""}`, "Bullets over ~40 words are skimmed past.", "Split into two bullets or trim to one line–two lines."));
  if (repeatedVerbs.length) checks.push(makeCheck("content", "verb-variety", "warn", "Repetitive verbs", repeatedVerbs.map(({ verb, count }) => `"${verb}" ×${count}`).join(", "), "Vary verbs so each bullet reads as a distinct achievement."));

  const weak = WEAK_PHRASES.flatMap(([pattern, label]) => (text.match(pattern) ? [label] : []));
  if (weak.length) checks.push(makeCheck("content", "weak-phrases", "warn", "Passive / weak phrasing", `Found: ${weak.map((phrase) => `"${phrase}"`).join(", ")}.`, 'Replace with what you achieved: "Responsible for testing" → "Tested 40+ API endpoints, catching 12 release-blocking bugs".'));
  const cliches = unique((text.match(CLICHES) || []).map((value) => value.toLowerCase()));
  if (cliches.length) checks.push(makeCheck("content", "cliches", "warn", "Buzzwords and clichés", `Found: ${cliches.slice(0, 5).join(", ")}.`, "Show these qualities through results instead of claiming them."));
  const pronouns = (text.match(/(?<![A-Za-z])(I|me|my|myself)(?![A-Za-z])/g) || []).length;
  if (pronouns >= 3) checks.push(makeCheck("content", "pronouns", "warn", "First-person pronouns", `"I/me/my" used ${pronouns} times.`, 'Drop pronouns: "I developed…" → "Developed…".'));

  const fresher = experienceYears < 1.5;
  const [minWords, maxWords] = fresher ? [250, 750] : [350, 1100];
  if (wordCount < minWords) checks.push(makeCheck("content", "length", "warn", `Short resume (${wordCount} words)`, `Under ~${minWords} words gives too little for keyword matching.`, "Expand projects and experience with specific, measurable bullets."));
  else if (wordCount > maxWords) checks.push(makeCheck("content", "length", "warn", `Long resume (${wordCount} words)`, fresher ? "Freshers are expected to fit on one page." : "Over ~2 pages is rarely read in full.", "Cut older or less relevant content."));
  else checks.push(makeCheck("content", "length", "pass", `Good length (${wordCount} words)`, fresher ? "Fits a one-page fresher resume." : "Within the range recruiters read."));
  if (meta.pages && meta.pages > (fresher ? 1 : 2)) checks.push(makeCheck("content", "pages", "warn", `${meta.pages} pages`, fresher ? "A fresher resume should be one page." : "Two pages is the ceiling for most roles.", "Trim to the most relevant content."));

  // India-specific clutter
  const personal = unique((text.match(/\b(date of birth|d\.?o\.?b\.?|father'?s name|mother'?s name|marital status|religion|caste|nationality|gender|sex\s*:|blood group|passport (?:no|number))\b/gi) || []).map((value) => value.toLowerCase()));
  if (personal.length) checks.push(makeCheck("india", "personal-details", "warn", "Unnecessary personal details", `Found: ${personal.join(", ")}.`, "Remove them — they use space, are never searched by an ATS, and can invite bias."));
  if (sections.names.includes("declaration") || /\bi hereby declare\b/i.test(text)) checks.push(makeCheck("india", "declaration", "warn", '"Declaration" section', "The declaration line adds nothing for a recruiter or ATS.", "Delete it and use the space for a project or skill."));
  if (/\b(career objective|objective)\b/i.test(text) && /\b(challenging|esteemed|growth of the (organi[sz]ation|company))\b/i.test(text)) checks.push(makeCheck("india", "objective", "warn", "Generic career objective", "Template objectives (\"seeking a challenging position in an esteemed organisation…\") are ignored.", "Replace with a 2–3 line summary: target title + top skills + one proof point."));
  return checks;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Main analysis
 * ──────────────────────────────────────────────────────────────────────────── */

const CONTEXT_SECTIONS = new Set(["experience", "internships", "projects", "summary", "leadership", "achievements", "publications"]);

function scoreChecks(checks) {
  if (!checks.length) return 1;
  const value = { pass: 1, warn: 0.5, fail: 0 };
  return checks.reduce((total, check) => total + value[check.status], 0) / checks.length;
}

function verdictFor(score, hasJd) {
  if (score >= 80) return { label: hasJd ? "Excellent match" : "Excellent", tone: "good", summary: hasJd ? "Likely to rank near the top of an ATS search for this role. Polish the few remaining items and apply." : "Your resume is well structured for ATS parsing. Paste a job description to check role fit." };
  if (score >= 70) return { label: hasJd ? "Strong match" : "Strong", tone: "good", summary: hasJd ? "Should clear most keyword filters. Closing the top gaps below will move you into the top band." : "Solid foundation. Fix the warnings below." };
  if (score >= 55) return { label: hasJd ? "Fair match" : "Fair", tone: "ok", summary: hasJd ? "May pass a loose filter but is unlikely to be ranked highly. Add the missing required skills you genuinely have." : "Several parsing or content issues are holding the resume back." };
  return { label: hasJd ? "Low match" : "Needs work", tone: "poor", summary: hasJd ? "Likely to be filtered out before a recruiter sees it. Start with the critical items below." : "Fix the failed checks first — they block parsing." };
}

/**
 * Analyse a resume against an optional job description.
 *
 * @param {object} input
 * @param {string} input.resumeText            extracted resume text
 * @param {string} [input.jobDescription]      job description text
 * @param {string} [input.jobTitle]            explicit target title (overrides detection)
 * @param {object} [input.meta]                extraction facts: { kind: 'pdf'|'docx'|'doc'|'text', pages, multiColumn, hasTables, hasImages, headerFooterText, requiresOcr }
 * @param {Array}  [input.extraSkills]         extra skill names or {name, category, aliases}
 * @param {Date}   [input.now]                 reference date (tests)
 */
export function analyzeAts({ resumeText, jobDescription = "", jobTitle = "", meta = {}, extraSkills = [], now = new Date() }) {
  const text = normalizeText(resumeText);
  const lower = text.toLowerCase();
  const sections = parseSections(text);
  const contact = detectContact(text);
  const dateRanges = findDateRanges(text, sections, now);
  const experience = computeExperience(dateRanges);
  const educationText = sections.contentOf("education");
  const degree = detectDegreeLevel(educationText || text);
  const fields = detectFields(educationText || text);
  const academics = detectAcademicScores(educationText || text);
  const graduationYear = detectGraduationYear(educationText, text);
  const certificationsFound = unique((text.match(CERTIFICATION_PATTERN) || []).map((value) => value.trim().toLowerCase()));
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const bulletInfo = analyzeBullets(text, sections);
  const taxonomy = getCompiledTaxonomy(extraSkills);

  // Every taxonomy skill present in the resume, with where it appears.
  const resumeSkills = new Map();
  for (const skill of taxonomy) {
    const hits = findSkill(skill, text);
    if (!hits.length) continue;
    const where = unique(hits.map((hit) => sections.sectionAt(hit.index)));
    resumeSkills.set(skill.id, { skill, count: hits.length, sections: where, inContext: where.some((section) => CONTEXT_SECTIONS.has(section)), spelling: hits[0].text });
  }
  const resumeGroups = new Map();
  for (const entry of resumeSkills.values()) if (entry.skill.group) resumeGroups.set(entry.skill.group, [...(resumeGroups.get(entry.skill.group) || []), entry.skill.name]);

  const parse = parseChecks({ text, meta, sections, contact, dateRanges });
  const content = contentChecks({ text, meta, bulletInfo, wordCount, experienceYears: experience.years, sections });
  const checks = [...parse, ...content];

  const resume = {
    wordCount,
    sections: sections.list,
    sectionNames: sections.names,
    contact: { email: contact.email, phone: contact.phone, linkedin: contact.linkedin, github: contact.github, portfolio: contact.portfolio, location: contact.location },
    experienceYears: experience.years,
    fullTimeYears: experience.fullTimeYears,
    roleCount: experience.roleCount,
    degreeLevel: degree.level,
    degreeLabel: degree.label,
    fields,
    cgpa: academics.cgpa,
    percent: academics.percent,
    graduationYear,
    certifications: certificationsFound,
    bulletCount: bulletInfo.bullets.length,
    metricBullets: bulletInfo.metricCount,
    actionBullets: bulletInfo.actionCount,
    skills: [...resumeSkills.values()].map(({ skill, count, sections: where }) => ({ term: skill.name, category: skill.category, count, sections: where })),
    pages: meta.pages || null,
  };

  const parseScore = scoreChecks(parse);
  const contentScore = scoreChecks(content);
  const hasJd = normalizeText(jobDescription).split(/\s+/).filter(Boolean).length >= 12;

  if (!hasJd) {
    // General ATS readiness without a target role.
    const sectionPoints = clamp(scoreChecks(parse.filter((check) => check.group === "sections")) * 100);
    const contactPoints = clamp(scoreChecks(parse.filter((check) => check.group === "contact")) * 100);
    const parsePoints = clamp(scoreChecks(parse.filter((check) => check.group === "parse")) * 100);
    const skillsPoints = clamp((Math.min([...resumeSkills.values()].filter(({ skill }) => !skill.soft).length, 10) / 10) * 100);
    const breakdown = [
      { id: "parse", label: "Parseability", max: 30, score: round1(parsePoints * 0.3), detail: "File readability, layout risks and date formats." },
      { id: "sections", label: "Sections & structure", max: 15, score: round1(sectionPoints * 0.15), detail: "Standard headings an ATS can map to fields." },
      { id: "contact", label: "Contact details", max: 10, score: round1(contactPoints * 0.1), detail: "Email, phone and LinkedIn in the body text." },
      { id: "content", label: "Content quality", max: 30, score: round1(contentScore * 30), detail: "Action verbs, measurable results, length, clutter." },
      { id: "skills", label: "Searchable hard skills", max: 15, score: round1(skillsPoints * 0.15), detail: `${[...resumeSkills.values()].filter(({ skill }) => !skill.soft).length} recognised hard skills (10+ for full marks).` },
    ];
    const score = Math.round(breakdown.reduce((total, item) => total + item.score, 0));
    return {
      version: ATS_ENGINE_VERSION,
      hasJobDescription: false,
      score,
      verdict: verdictFor(score, false),
      breakdown,
      resume,
      job: null,
      keywords: { hard: [], soft: [], other: [] },
      knockouts: [],
      checks,
      recommendations: buildRecommendations({ checks, keywords: null, job: null, resume, knockouts: [] }),
      suggestions: null,
    };
  }

  const job = parseJobDescription(jobDescription, { jobTitle, extraSkills });

  // ── Hard & soft skill matching ──
  const matchSkill = (jdSkill) => {
    const found = resumeSkills.get(jdSkill.id);
    if (found) {
      const exactSpelling = found.spelling.toLowerCase().replace(/[\s.-]/g, "") === jdSkill.jdSpelling.toLowerCase().replace(/[\s.-]/g, "");
      return {
        ...jdSkill,
        status: "matched",
        resumeCount: found.count,
        inContext: found.inContext,
        sections: found.sections,
        resumeSpelling: found.spelling,
        exactSpelling,
        credit: found.inContext || jdSkill.soft ? 1 : 0.85,
      };
    }
    const related = jdSkill.group ? (resumeGroups.get(jdSkill.group) || []).filter((name) => name !== jdSkill.term) : [];
    if (related.length) return { ...jdSkill, status: "related", resumeCount: 0, inContext: false, sections: [], relatedTo: related, credit: 0.4 };
    return { ...jdSkill, status: "missing", resumeCount: 0, inContext: false, sections: [], credit: 0 };
  };
  const hard = job.hardSkills.map(matchSkill);
  const soft = job.softSkills.map(matchSkill);

  const resumeStems = new Set(stemTokens(text).map(stem));
  const resumeStemPairs = new Set();
  const tokenStems = stemTokens(text).map(stem);
  for (let index = 0; index < tokenStems.length - 1; index += 1) resumeStemPairs.add(`${tokenStems[index]} ${tokenStems[index + 1]}`);
  const other = job.otherKeywords.map((keyword) => {
    const present = resumeHasOther(resumeStems, resumeStemPairs, lower, keyword);
    return { ...keyword, status: present ? "matched" : "missing", credit: present ? 1 : 0 };
  });

  const weighted = (items) => {
    const total = items.reduce((sum, item) => sum + item.weight, 0);
    if (!total) return null;
    return items.reduce((sum, item) => sum + item.weight * item.credit, 0) / total;
  };
  const hardRatio = weighted(hard);
  const softRatio = weighted(soft);
  const otherRatio = weighted(other);

  // ── Job title ──
  let titleScore = 1;
  let titleStatus = "not-detected";
  if (job.title) {
    const exact = new RegExp(`(?<![a-z0-9])${escapeRegExp(job.title.toLowerCase()).replace(/\\ /g, "\\s+")}(?![a-z0-9])`).test(lower);
    const core = job.coreTitle.toLowerCase();
    const coreExact = core && new RegExp(`(?<![a-z0-9])${escapeRegExp(core).replace(/\\ /g, "\\s+")}(?![a-z0-9])`).test(lower);
    const coreWords = core.split(/\s+/).filter((word) => word.length > 2);
    const wordsHit = coreWords.filter((word) => resumeStems.has(stem(word))).length;
    if (exact) { titleScore = 1; titleStatus = "exact"; }
    else if (coreExact) { titleScore = 0.85; titleStatus = "core"; }
    else if (coreWords.length && wordsHit / coreWords.length >= 0.5) { titleScore = 0.45; titleStatus = "partial"; }
    else { titleScore = 0; titleStatus = "missing"; }
  }

  // ── Experience ──
  let experienceScore = 1;
  let experienceStatus = "no-requirement";
  if (job.minYears !== null && job.minYears > 0) {
    const have = experience.years;
    if (have >= job.minYears) { experienceScore = 1; experienceStatus = "meets"; }
    else if (have >= job.minYears - 0.5) { experienceScore = 0.8; experienceStatus = "close"; }
    else { experienceScore = clamp(have / job.minYears, 0, 1) * 0.7; experienceStatus = "below"; }
  } else if (job.minYears === 0) {
    experienceStatus = "fresher";
  }

  // ── Education ──
  const req = job.education;
  let educationParts = [];
  if (req.level) {
    const levelOk = degree.level >= req.level;
    educationParts.push({ ok: levelOk ? 1 : degree.level === req.level - 1 && req.preferredOnly ? 0.6 : degree.level ? 0.3 : 0, weight: 5 });
    if (req.fields.length) {
      const fieldOk = req.fields.some((field) => fields.includes(field));
      educationParts.push({ ok: fieldOk ? 1 : req.relatedFieldOk ? 0.6 : 0.2, weight: 2 });
    }
  } else {
    educationParts.push({ ok: sections.names.includes("education") ? 1 : 0.5, weight: 5 });
  }
  if (req.minCgpa !== null) educationParts.push({ ok: academics.cgpa === null ? 0.5 : academics.cgpa >= req.minCgpa ? 1 : 0, weight: 2 });
  if (req.minPercent !== null) educationParts.push({ ok: academics.percent === null ? 0.5 : academics.percent >= req.minPercent ? 1 : 0, weight: 2 });
  if (req.batchYears.length) educationParts.push({ ok: graduationYear === null ? 0.5 : req.batchYears.includes(graduationYear) ? 1 : 0, weight: 2 });
  let certMatched = [];
  let certMissing = [];
  if (job.certifications.length) {
    certMatched = job.certifications.filter((cert) => lower.includes(cert.toLowerCase().slice(0, 14)));
    certMissing = job.certifications.filter((cert) => !certMatched.includes(cert));
    educationParts.push({ ok: certMatched.length / job.certifications.length, weight: 2 });
  }
  const educationWeight = educationParts.reduce((sum, part) => sum + part.weight, 0);
  const educationScore = educationParts.reduce((sum, part) => sum + part.ok * part.weight, 0) / educationWeight;

  // ── Keyword context (skills proven in experience/projects, not just listed) ──
  const matchedHard = hard.filter((item) => item.status === "matched");
  const contextRatio = matchedHard.length ? matchedHard.filter((item) => item.inContext).length / matchedHard.length : 0;
  const stuffed = matchedHard.filter((item) => item.resumeCount >= 8 || (item.resumeCount >= 5 && item.resumeCount > item.jdCount * 3));

  // ── Weights (sum 100) ──
  const breakdown = [
    { id: "hard-skills", label: "Hard skills match", max: 35, ratio: hardRatio ?? 0.5, detail: hard.length ? `${matchedHard.length} of ${hard.length} required/important skills found${hard.some((item) => item.status === "related") ? `, ${hard.filter((item) => item.status === "related").length} via a related skill` : ""}.` : "No recognised hard skills in the JD — scored on other keywords instead." },
    { id: "job-title", label: "Job title match", max: 10, ratio: titleScore, detail: job.title ? { exact: `"${job.title}" appears in your resume.`, core: `"${job.coreTitle}" appears; the exact title "${job.title}" does not.`, partial: `Only part of "${job.title}" appears.`, missing: `"${job.title}" does not appear anywhere.` }[titleStatus] : "No job title detected in the JD — enter it for a more accurate score." },
    { id: "experience", label: "Experience level", max: 10, ratio: experienceScore, detail: job.minYears ? `JD asks for ${job.minYears}+ years; ${experience.years} years detected from your dated roles${experience.roleCount ? "" : " (none found)"}.` : job.fresherFriendly ? "Fresher / entry-level role." : "No years-of-experience requirement found." },
    { id: "education", label: "Education & eligibility", max: 10, ratio: educationScore, detail: [req.level ? `${req.levelLabel} required${req.preferredOnly ? " (preferred)" : ""}; you have ${degree.label}.` : "No specific degree requirement.", req.minCgpa !== null ? `CGPA ≥ ${req.minCgpa}; yours: ${academics.cgpa ?? "not found"}.` : "", req.minPercent !== null ? `≥ ${req.minPercent}%; yours: ${academics.percent ?? "not found"}${academics.percent !== null ? "%" : ""}.` : "", req.batchYears.length ? `Batch ${req.batchYears.join("/")}; yours: ${graduationYear ?? "not found"}.` : "", job.certifications.length ? `Certifications: ${certMatched.length}/${job.certifications.length}.` : ""].filter(Boolean).join(" ") },
    { id: "keywords", label: "Soft skills & other keywords", max: 10, ratio: weightedAverage([[softRatio, 4], [otherRatio, 6]]), detail: `${soft.filter((item) => item.status === "matched").length}/${soft.length} soft skills · ${other.filter((item) => item.status === "matched").length}/${other.length} other JD terms.` },
    { id: "context", label: "Skills proven in context", max: 5, ratio: matchedHard.length ? contextRatio * (stuffed.length ? 0.6 : 1) : 0, detail: matchedHard.length ? `${matchedHard.filter((item) => item.inContext).length} of ${matchedHard.length} matched skills also appear in Experience/Projects${stuffed.length ? `; possible keyword stuffing: ${stuffed.map((item) => item.term).join(", ")}` : ""}.` : "No matched hard skills yet." },
    { id: "parse", label: "ATS parseability", max: 12, ratio: parseScore, detail: `${parse.filter((check) => check.status === "pass").length}/${parse.length} format, section and contact checks passed.` },
    { id: "content", label: "Content quality", max: 8, ratio: contentScore, detail: `${content.filter((check) => check.status === "pass").length}/${content.length} writing checks passed.` },
  ].map((item) => ({ ...item, score: round1(item.max * clamp(item.ratio, 0, 1)) }));

  let score = Math.round(breakdown.reduce((total, item) => total + item.score, 0));

  // ── Knock-outs: things a recruiter filter rejects outright ──
  const knockouts = [];
  const missingRequired = hard.filter((item) => item.tier === "required" && item.status !== "matched");
  if (missingRequired.length) knockouts.push({ id: "required-skills", title: `${missingRequired.length} required skill${missingRequired.length > 1 ? "s" : ""} missing`, detail: missingRequired.map((item) => item.term).join(", ") });
  if (experienceStatus === "below") knockouts.push({ id: "experience", title: "Below the experience requirement", detail: `Needs ${job.minYears}+ years; ${experience.years} years detected. Check that every role has a start and end date.` });
  if (req.level && !req.preferredOnly && degree.level < req.level) knockouts.push({ id: "degree", title: `${req.levelLabel} degree not found`, detail: degree.level ? `Detected ${degree.label}.` : "No degree detected — write it out in full (e.g. B.Tech in Computer Science)." });
  if (req.minCgpa !== null && academics.cgpa !== null && academics.cgpa < req.minCgpa) knockouts.push({ id: "cgpa", title: "CGPA below cut-off", detail: `JD: ${req.minCgpa}+, resume: ${academics.cgpa}.` });
  if (req.minPercent !== null && academics.percent !== null && academics.percent < req.minPercent) knockouts.push({ id: "percent", title: "Percentage below cut-off", detail: `JD: ${req.minPercent}%+, lowest on resume: ${academics.percent}%.` });
  if (req.batchYears.length && graduationYear !== null && !req.batchYears.includes(graduationYear)) knockouts.push({ id: "batch", title: "Graduation batch not eligible", detail: `JD: ${req.batchYears.join("/")}, resume: ${graduationYear}.` });
  if (parse.some((check) => check.id === "text-layer" && check.status === "fail")) knockouts.push({ id: "unreadable", title: "Resume is unreadable to an ATS", detail: "No text layer — every other score is meaningless until this is fixed." });

  // Hard caps: a strong keyword score cannot hide a hard rejection.
  if (knockouts.some((item) => item.id === "unreadable")) score = Math.min(score, 20);
  if (knockouts.some((item) => ["degree", "batch", "cgpa", "percent"].includes(item.id))) score = Math.min(score, 60);
  if (missingRequired.length >= 3 && hard.filter((item) => item.tier === "required").length >= 4) score = Math.min(score, 65);

  const keywords = { hard, soft, other };
  const result = {
    version: ATS_ENGINE_VERSION,
    hasJobDescription: true,
    score,
    verdict: verdictFor(score, true),
    breakdown: breakdown.map(({ ratio, ...item }) => item),
    resume,
    job: {
      title: job.title,
      coreTitle: job.coreTitle,
      titleStatus,
      minYears: job.minYears,
      fresherFriendly: job.fresherFriendly,
      experienceStatus,
      education: req,
      certifications: job.certifications,
      certificationsMissing: certMissing,
      wordCount: job.wordCount,
    },
    keywords,
    keywordTable: [...hard, ...soft, ...other.map((item) => ({ ...item, category: "keyword" }))]
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 30)
      .map((item) => ({ term: item.term, tier: item.tier, category: item.category, jdCount: item.jdCount, resumeCount: item.status === "matched" ? item.resumeCount ?? countOccurrences(lower, item.term) : 0, status: item.status })),
    knockouts,
    checks,
  };
  result.recommendations = buildRecommendations({ checks, keywords, job: result.job, resume, knockouts, stuffed, titleStatus, jobTitle: job.title });
  result.suggestions = buildSuggestions({ job, hard, soft, resume, titleStatus });
  return result;
}

function weightedAverage(pairs) {
  const valid = pairs.filter(([value]) => value !== null && value !== undefined);
  if (!valid.length) return 0.7;
  const total = valid.reduce((sum, [, weight]) => sum + weight, 0);
  return valid.reduce((sum, [value, weight]) => sum + value * weight, 0) / total;
}

function countOccurrences(haystack, term) {
  const pattern = new RegExp(`(?<![a-z0-9])${escapeRegExp(String(term).toLowerCase())}(?![a-z0-9])`, "g");
  return (haystack.match(pattern) || []).length;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Recommendations & suggestions
 * ──────────────────────────────────────────────────────────────────────────── */

const PRIORITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };

function buildRecommendations({ checks, keywords, job, resume, knockouts, stuffed = [], titleStatus, jobTitle }) {
  const items = [];
  const push = (priority, area, title, detail) => items.push({ priority, area, title, detail });

  if (knockouts.some((item) => item.id === "unreadable")) push("critical", "Format", "Make the resume readable", "Re-export as a text-based PDF or DOCX. Nothing else matters until text can be extracted.");

  if (keywords) {
    const missingRequired = keywords.hard.filter((item) => item.tier === "required" && item.status === "missing");
    const relatedRequired = keywords.hard.filter((item) => item.status === "related");
    const missingImportant = keywords.hard.filter((item) => item.tier !== "required" && item.status === "missing");
    if (missingRequired.length) push("critical", "Keywords", `Add the required skills you genuinely have: ${missingRequired.slice(0, 6).map((item) => item.term).join(", ")}`, "These are hard requirements in the JD. Put each one in your Skills section AND inside a project or experience bullet that shows how you used it. Never add a skill you cannot discuss in an interview.");
    if (relatedRequired.length) push("high", "Keywords", "Use the employer's exact term, not just a related one", relatedRequired.map((item) => `JD asks for ${item.term}; you list ${item.relatedTo.join("/")}`).join(". ") + ". Keyword filters match exact terms — if you have used it, name it explicitly; otherwise mention the transferable experience.");
    if (missingImportant.length) push(missingRequired.length ? "medium" : "high", "Keywords", `Consider adding: ${missingImportant.slice(0, 6).map((item) => item.term).join(", ")}`, "Mentioned in the responsibilities or preferred skills. Each one you can truthfully add raises your rank.");
    const listedOnly = keywords.hard.filter((item) => item.status === "matched" && !item.inContext);
    if (listedOnly.length >= 2) push("medium", "Keywords", "Prove listed skills in your bullets", `${listedOnly.slice(0, 5).map((item) => item.term).join(", ")} only appear in your Skills list. Add them to a project/experience bullet ("Built a ${listedOnly[0].term} …") so they count as demonstrated experience.`);
    const spellingMismatch = keywords.hard.filter((item) => item.status === "matched" && item.exactSpelling === false);
    if (spellingMismatch.length) push("low", "Keywords", "Mirror the JD's spelling", spellingMismatch.slice(0, 4).map((item) => `"${item.resumeSpelling}" → also write "${item.jdSpelling}"`).join("; ") + ". Include both the acronym and the full form at least once.");
    if (stuffed.length) push("medium", "Keywords", "Avoid keyword stuffing", `${stuffed.map((item) => item.term).join(", ")} repeat unusually often. Recruiters notice, and some systems penalise it.`);
    const missingOther = keywords.other.filter((item) => item.status === "missing" && item.tier !== "preferred");
    if (missingOther.length) push("low", "Keywords", "Reuse the JD's own language", `Terms like ${missingOther.slice(0, 5).map((item) => `"${item.term}"`).join(", ")} appear in the JD but not in your resume. Use them where they accurately describe your work.`);
    const missingSoft = keywords.soft.filter((item) => item.status === "missing");
    if (missingSoft.length) push("low", "Keywords", `Show soft skills through results: ${missingSoft.slice(0, 4).map((item) => item.term).join(", ")}`, 'Rather than listing them, write bullets that demonstrate them ("Led a 4-person team…", "Presented findings to…").');
  }
  if (job && jobTitle && titleStatus !== "exact") push("high", "Title", `Put the exact title "${jobTitle}" in your headline or summary`, "Recruiters search an ATS by job title first. Use the JD's wording exactly (only if it honestly describes your target role).");
  for (const knockout of knockouts) {
    if (knockout.id === "experience") push("high", "Experience", knockout.title, `${knockout.detail} Include internships, freelance work and long projects with dates if they are relevant.`);
    if (["degree", "cgpa", "percent", "batch"].includes(knockout.id)) push("critical", "Eligibility", knockout.title, `${knockout.detail} Campus and fresher filters often reject automatically on this; confirm you are eligible before applying, and write the value exactly as the JD does (e.g. "CGPA: 8.2/10").`);
  }
  if (job?.certificationsMissing?.length) push("medium", "Certifications", `JD mentions: ${job.certificationsMissing.join(", ")}`, "If you hold it, list it under Certifications with the exact name. If not, consider whether it is required or optional for this role.");

  for (const check of checks) {
    if (check.status === "pass") continue;
    const priority = check.status === "fail" ? (check.group === "parse" || check.group === "contact" ? "critical" : "high") : check.group === "parse" ? "high" : check.group === "india" ? "low" : "medium";
    push(priority, { parse: "Format", contact: "Contact", sections: "Structure", content: "Content", india: "Clean-up" }[check.group] || "General", check.label, `${check.detail}${check.fix ? ` ${check.fix}` : ""}`);
  }
  if (resume && resume.degreeLevel === 0) push("medium", "Education", "Degree not detected", "Write your degree in full with the branch, institute, years and CGPA/percentage, e.g. \"B.Tech, Computer Science — XYZ Institute of Technology, 2021–2025, CGPA 8.1/10\".");

  return items.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
}

const BULLET_TEMPLATES = {
  language: "Developed {feature} in {skill}, {result}.",
  framework: "Built {feature} using {skill}, {result}.",
  web: "Implemented {feature} with {skill}, {result}.",
  database: "Designed and optimised {skill} queries/schemas for {feature}, {result}.",
  cloud: "Deployed {feature} on {skill}, {result}.",
  devops: "Automated {process} using {skill}, {result}.",
  data: "Analysed {dataset} using {skill} to {insight}, {result}.",
  ml: "Trained a {skill} model to {goal}, achieving {metric}.",
  testing: "Wrote {count} {skill} tests for {feature}, {result}.",
  design: "Designed {deliverable} in {skill}, {result}.",
  business: "Applied {skill} to {initiative}, {result}.",
  finance: "Performed {skill} for {scope}, {result}.",
  marketing: "Ran {skill} for {campaign}, {result}.",
  hr: "Managed {skill} for {scope}, {result}.",
  default: "Used {skill} to {action}, {result}.",
};

function buildSuggestions({ job, hard, soft, resume, titleStatus }) {
  const matched = hard.filter((item) => item.status === "matched");
  const missing = hard.filter((item) => item.status !== "matched");
  const top = matched.slice(0, 5).map((item) => item.term);
  const years = resume.experienceYears;
  const title = job.title || "Professional";
  const listOf = (items) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items[0] || "");
  const opener = years >= 1
    ? `${title} with ${Math.floor(years)}+ years of experience in`
    : `${title}${resume.degreeLevel >= 2 ? ` (${resume.degreeLabel} graduate${resume.graduationYear ? `, ${resume.graduationYear}` : ""})` : ""} skilled in`;
  const summary = top.length
    ? `${opener} ${listOf(top)}. [Add one proof point — a project or result with a number.] [Add what you want to do in this role, using the JD's wording.]`
    : `${title}. [Add the 3–4 skills from the job description that you genuinely have, plus one measurable achievement.]`;

  const grouped = new Map();
  for (const item of [...matched, ...missing]) {
    const label = CATEGORY_LABELS[item.category] || "Skills";
    const list = grouped.get(label) || [];
    list.push({ term: item.term, have: item.status === "matched", tier: item.tier });
    grouped.set(label, list);
  }
  const skillsSection = [...grouped.entries()].map(([category, items]) => ({ category, items }));

  const bulletIdeas = missing
    .filter((item) => item.tier !== "preferred")
    .slice(0, 6)
    .map((item) => ({
      skill: item.term,
      // Placeholders use [brackets] like the summary starter, so users know what to replace.
      template: (BULLET_TEMPLATES[item.category] || BULLET_TEMPLATES.default).replace("{skill}", item.term).replace(/\{(\w+)\}/g, "[$1]"),
    }));

  return {
    headline: job.title && titleStatus !== "exact" ? `${job.title} | ${top.slice(0, 3).join(" | ") || "your top skills"}` : null,
    summary,
    skillsSection,
    bulletIdeas,
    softSkillsToDemonstrate: soft.filter((item) => item.status !== "matched").map((item) => item.term),
  };
}

/** Convenience for UIs: the score band colours/labels. */
export function scoreBand(score) {
  if (score >= 80) return "excellent";
  if (score >= 70) return "strong";
  if (score >= 55) return "fair";
  return "low";
}
