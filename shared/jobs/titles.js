/**
 * Job-title intelligence: normalise titles, group them into role families and
 * score how close two titles are ("BI Analyst" is close to "Data Analyst").
 * Works offline; AI-suggested related titles are added on top by the backend.
 * Pure functions (tested in Node).
 */
import { cleanJobTitle } from "../ats/ats-engine.js";

/** Role families. `adjacent` lists families a candidate can usually move into. */
export const ROLE_FAMILIES = [
  { id: "data-analyst", label: "Data & BI analysis", adjacent: ["business-analyst", "data-scientist"], titles: ["data analyst", "business data analyst", "bi analyst", "business intelligence analyst", "reporting analyst", "mis analyst", "mis executive", "power bi developer", "tableau developer", "analytics consultant", "insights analyst", "product analyst", "marketing analyst", "operations analyst", "data analytics associate"] },
  { id: "business-analyst", label: "Business analysis", adjacent: ["data-analyst", "product-manager"], titles: ["business analyst", "junior business analyst", "functional analyst", "business systems analyst", "requirements analyst", "process analyst", "it business analyst"] },
  { id: "data-scientist", label: "Data science & ML", adjacent: ["data-analyst", "data-engineer"], titles: ["data scientist", "machine learning engineer", "ml engineer", "ai engineer", "applied scientist", "nlp engineer", "computer vision engineer", "research scientist", "deep learning engineer", "generative ai engineer"] },
  { id: "data-engineer", label: "Data engineering", adjacent: ["data-scientist", "backend"], titles: ["data engineer", "etl developer", "big data engineer", "analytics engineer", "data platform engineer", "database developer", "sql developer"] },
  { id: "backend", label: "Backend development", adjacent: ["fullstack", "data-engineer", "devops"], titles: ["backend developer", "backend engineer", "java developer", "python developer", "node js developer", "nodejs developer", "golang developer", ".net developer", "dotnet developer", "php developer", "api developer", "software engineer backend"] },
  { id: "frontend", label: "Frontend development", adjacent: ["fullstack", "ui-ux"], titles: ["frontend developer", "front end developer", "frontend engineer", "react developer", "react js developer", "angular developer", "ui developer", "web developer", "javascript developer", "vue js developer"] },
  { id: "fullstack", label: "Full-stack & software engineering", adjacent: ["backend", "frontend", "mobile"], titles: ["full stack developer", "fullstack developer", "full stack engineer", "software engineer", "software developer", "sde", "software development engineer", "application developer", "programmer", "mern stack developer", "mean stack developer", "graduate engineer trainee software"] },
  { id: "mobile", label: "Mobile development", adjacent: ["frontend", "fullstack"], titles: ["android developer", "ios developer", "mobile developer", "mobile app developer", "flutter developer", "react native developer", "kotlin developer", "swift developer"] },
  { id: "devops", label: "DevOps & cloud", adjacent: ["backend", "sysadmin"], titles: ["devops engineer", "cloud engineer", "site reliability engineer", "sre", "platform engineer", "aws engineer", "azure engineer", "cloud administrator", "build and release engineer", "infrastructure engineer"] },
  { id: "qa", label: "Quality & testing", adjacent: ["fullstack"], titles: ["qa engineer", "quality assurance engineer", "software tester", "test engineer", "automation tester", "manual tester", "qa analyst", "sdet", "test analyst", "selenium tester"] },
  { id: "security", label: "Cybersecurity", adjacent: ["sysadmin", "devops"], titles: ["cyber security analyst", "cybersecurity analyst", "security analyst", "soc analyst", "information security analyst", "security engineer", "penetration tester", "vapt analyst", "network security engineer"] },
  { id: "sysadmin", label: "IT infrastructure & support", adjacent: ["devops", "security", "support"], titles: ["system administrator", "network engineer", "network administrator", "it support engineer", "desktop support engineer", "it administrator", "technical support engineer", "linux administrator"] },
  { id: "ui-ux", label: "Design", adjacent: ["frontend", "graphic-design"], titles: ["ui ux designer", "ui designer", "ux designer", "product designer", "interaction designer", "ux researcher", "visual designer"] },
  { id: "graphic-design", label: "Graphic & video", adjacent: ["ui-ux", "marketing"], titles: ["graphic designer", "visual designer", "video editor", "motion graphics designer", "creative designer", "multimedia designer"] },
  { id: "product-manager", label: "Product management", adjacent: ["business-analyst", "project-manager"], titles: ["product manager", "associate product manager", "product owner", "technical product manager", "product executive"] },
  { id: "project-manager", label: "Project & programme management", adjacent: ["product-manager", "operations"], titles: ["project manager", "project coordinator", "program manager", "programme manager", "scrum master", "delivery manager", "pmo analyst"] },
  { id: "marketing", label: "Marketing", adjacent: ["content", "sales"], titles: ["digital marketing executive", "digital marketing specialist", "marketing executive", "seo executive", "seo analyst", "social media executive", "social media manager", "performance marketing executive", "growth marketer", "marketing associate", "brand executive", "sem specialist"] },
  { id: "content", label: "Content & writing", adjacent: ["marketing"], titles: ["content writer", "copywriter", "technical writer", "content strategist", "content editor", "content executive"] },
  { id: "sales", label: "Sales & business development", adjacent: ["marketing", "support"], titles: ["sales executive", "business development executive", "business development associate", "inside sales executive", "sales associate", "account executive", "key account manager", "relationship manager", "sales manager", "bde", "bda"] },
  { id: "support", label: "Customer support & success", adjacent: ["sales", "operations"], titles: ["customer support executive", "customer service executive", "customer success manager", "customer care executive", "technical support executive", "client servicing executive", "bpo executive", "voice process executive"] },
  { id: "hr", label: "HR & recruitment", adjacent: ["operations"], titles: ["hr executive", "hr generalist", "human resources executive", "recruiter", "talent acquisition executive", "it recruiter", "technical recruiter", "hr business partner", "hr associate", "payroll executive"] },
  { id: "finance", label: "Finance & accounting", adjacent: ["operations"], titles: ["accountant", "accounts executive", "financial analyst", "finance executive", "audit associate", "tax associate", "chartered accountant", "accounts payable executive", "credit analyst", "investment analyst", "equity research analyst"] },
  { id: "operations", label: "Operations", adjacent: ["project-manager", "support"], titles: ["operations executive", "operations associate", "operations manager", "supply chain executive", "logistics executive", "procurement executive", "back office executive", "admin executive"] },
  { id: "mechanical", label: "Mechanical engineering", adjacent: ["production"], titles: ["mechanical engineer", "design engineer mechanical", "cad engineer", "maintenance engineer", "service engineer", "hvac engineer", "automobile engineer"] },
  { id: "production", label: "Production & quality (manufacturing)", adjacent: ["mechanical", "electrical"], titles: ["production engineer", "quality engineer", "process engineer", "manufacturing engineer", "plant engineer", "quality control engineer", "graduate engineer trainee"] },
  { id: "electrical", label: "Electrical & electronics", adjacent: ["production", "embedded"], titles: ["electrical engineer", "electronics engineer", "electrical design engineer", "instrumentation engineer", "power engineer"] },
  { id: "embedded", label: "Embedded & hardware", adjacent: ["electrical"], titles: ["embedded engineer", "embedded software engineer", "firmware engineer", "vlsi engineer", "hardware engineer", "iot engineer", "pcb design engineer"] },
  { id: "civil", label: "Civil engineering", adjacent: [], titles: ["civil engineer", "site engineer", "structural engineer", "quantity surveyor", "planning engineer", "billing engineer"] },
];

const SENIORITY = [
  { level: 0, pattern: /\b(intern|internship|trainee|apprentice|fresher|graduate engineer trainee|get)\b/i },
  { level: 4, pattern: /\b(head|director|vp|vice president|chief|cto|cfo|ceo|principal)\b/i },
  { level: 3, pattern: /\b(senior|sr|lead|staff|manager|architect)\b/i },
  { level: 1, pattern: /\b(junior|jr|associate|entry[\s-]?level|executive|i)\b/i },
];

/** 0 intern/trainee · 1 junior/associate · 2 mid (unstated) · 3 senior/lead/manager · 4 head/director. */
export function seniorityLevel(title) {
  const text = String(title || "");
  for (const { level, pattern } of SENIORITY) if (pattern.test(text)) return level;
  return 2;
}

const ABBREVIATIONS = [
  [/\bsr\.?(?=\s|$)/g, "senior"],
  [/\bjr\.?(?=\s|$)/g, "junior"],
  [/\bdev\b/g, "developer"],
  [/\bengg?\.?(?=\s|$)/g, "engineer"],
  [/\bmgr\b/g, "manager"],
  [/\bexec\b/g, "executive"],
  [/\bfront[\s-]end\b/g, "frontend"],
  [/\bback[\s-]end\b/g, "backend"],
  [/\bfull[\s-]?stack\b/g, "full stack"],
  [/\bnode\.?js\b/g, "node js"],
  [/\breact\.?js\b/g, "react js"],
  [/\bui\s*\/\s*ux\b|\bui-ux\b/g, "ui ux"],
  [/\bbusiness intelligence\b/g, "bi"],
  [/\bm\.?i\.?s\b/g, "mis"],
];

const STRIP_WORDS = /\b(senior|junior|lead|staff|principal|associate|assistant|trainee|intern|internship|fresher|freshers|entry level|graduate|level \d|i{1,3}|iv|ii|remote|hybrid|onsite|work from home|wfh|full time|part time|contract|urgent|hiring|immediate joiner|immediate joiners)\b/g;

/** "Sr. Power BI Developer - Remote (3-5 yrs)" → "power bi developer". */
export function normalizeTitle(title) {
  let text = cleanJobTitle(String(title || "")).toLowerCase();
  for (const [pattern, replacement] of ABBREVIATIONS) text = text.replace(pattern, replacement);
  return text.replace(/[^a-z0-9+#.\s]/g, " ").replace(STRIP_WORDS, " ").replace(/\s+/g, " ").trim();
}

const STOP = new Set(["and", "of", "the", "for", "in", "with", "a", "an", "to", "at", "&"]);
const GENERIC = new Set(["executive", "specialist", "consultant", "officer", "associate", "manager", "engineer", "developer", "analyst"]);

// A phrase that normalises to one generic word ("Graduate Engineer Trainee" → "engineer") would claim every engineer title.
const FAMILY_PHRASES = ROLE_FAMILIES.flatMap((family) => family.titles.map((title) => ({ family, phrase: normalizeTitle(title) })))
  .filter(({ phrase }) => phrase && !GENERIC.has(phrase))
  .sort((a, b) => b.phrase.length - a.phrase.length);

function containsPhrase(text, phrase) {
  return Boolean(phrase) && ` ${text} `.includes(` ${phrase} `);
}

/** The role family a title belongs to (longest phrase wins), or null. */
export function familyOf(title) {
  const text = normalizeTitle(title);
  if (!text) return null;
  return FAMILY_PHRASES.find(({ phrase }) => containsPhrase(text, phrase))?.family || null;
}

function tokens(text) {
  return normalizeTitle(text).split(" ").filter((word) => word && !STOP.has(word));
}

/**
 * Similarity of two titles in [0, 1].
 * 1 exact (after normalisation) · 0.85 same family · 0.6 adjacent family · token overlap otherwise
 * (generic words such as "engineer" alone never make two titles similar).
 */
export function titleSimilarity(a, b) {
  const left = normalizeTitle(a);
  const right = normalizeTitle(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  // A lone generic word doesn't count: "Executive Assistant" normalises to "executive", which is not an "Accounts Executive".
  const contains = (text, phrase) => !GENERIC.has(phrase) && containsPhrase(text, phrase);
  if (contains(left, right) || contains(right, left)) return 0.92;
  const familyA = familyOf(left);
  const familyB = familyOf(right);
  let score = 0;
  if (familyA && familyB) {
    if (familyA.id === familyB.id) score = 0.85;
    else if (familyA.adjacent.includes(familyB.id) || familyB.adjacent.includes(familyA.id)) score = 0.6;
  }
  const leftTokens = new Set(tokens(left));
  const rightTokens = new Set(tokens(right));
  const shared = [...leftTokens].filter((word) => rightTokens.has(word));
  const specificShared = shared.filter((word) => !GENERIC.has(word));
  if (specificShared.length) {
    const dice = (2 * shared.length) / (leftTokens.size + rightTokens.size);
    score = Math.max(score, Math.min(0.8, dice));
  }
  return Math.round(score * 100) / 100;
}

function titleCase(text) {
  return text.replace(/\b([a-z])/g, (letter) => letter.toUpperCase())
    .replace(/\b(Bi|Mis|Ui|Ux|Qa|Sre|Sde|Sdet|Hr|Seo|Sem|Ml|Ai|Nlp|Etl|Sql|Aws|It|Iot|Vlsi|Pcb|Hvac|Pmo|Vapt|Soc|Bpo|Bde|Bda|Mern|Mean|Api)\b/g, (word) => word.toUpperCase())
    .replace(/\bJs\b/g, "JS").replace(/\.Net\b/g, ".NET");
}

/** Equivalent and adjacent titles for a title, best first, excluding the title itself. */
export function relatedTitles(title, max = 10) {
  const family = familyOf(title);
  if (!family) return [];
  const self = normalizeTitle(title);
  const same = family.titles.filter((item) => normalizeTitle(item) !== self);
  const adjacent = family.adjacent.flatMap((id) => ROLE_FAMILIES.find((item) => item.id === id)?.titles.slice(0, 2) || []);
  return [...new Set([...same, ...adjacent])].slice(0, max).map(titleCase);
}

export { titleCase as formatTitle };
