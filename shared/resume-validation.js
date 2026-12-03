const RESUME_HEADINGS = [
  "summary",
  "professional summary",
  "career summary",
  "profile summary",
  "professional profile",
  "objective",
  "career objective",
  "experience",
  "work experience",
  "professional experience",
  "employment history",
  "work history",
  "education",
  "academic background",
  "educational background",
  "educational qualifications",
  "academic qualifications",
  "projects",
  "academic projects",
  "personal projects",
  "key projects",
  "skills",
  "technical skills",
  "key skills",
  "core skills",
  "core competencies",
  "certifications",
  "professional certificates",
  "professional certifications",
  "certificates",
  "achievements",
  "awards",
  "publications",
  "research publications",
  "internships",
  "internship",
  "positions of responsibility",
  "extracurricular activities",
  "extra curricular activities",
  "extra-curricular activities",
  "hackathons",
  "languages",
  "training",
];

/**
 * Signals of bills, receipts, statements and mark sheets. One signal alone
 * proves nothing — a resume can mention a "Smart Invoice Generator" project or
 * a "Lecture Transcript Summarizer". Several distinct signals together, in a
 * document without resume headings, mean it is not a resume.
 */
const NON_RESUME_SIGNALS = [
  /\b(?:electricity|utility|water|gas|phone|mobile)\s+bill\b/i,
  /\b(?:consumer|account|meter|customer|invoice|bill)\s*(?:number|no\.?|id)\b/i,
  /\b(?:amount due|total due|due date|bill period|billing period)\b/i,
  /\b(?:units consumed|meter reading|kilowatt[\s-]?hours?|kwh)\b/i,
  /\b(?:tax invoice|invoice date|gstin|hsn|sub[\s-]?total|grand total)\b/i,
  /\b(?:payment receipt|transaction receipt|receipt no\.?|transaction id|amount paid)\b/i,
  /\b(?:bank statement|opening balance|closing balance|ifsc)\b/i,
  /\b(?:marksheet|mark sheet|grade card|statement of marks|hall ticket|admit card|roll no\.?)\b/i,
];

export function countNonResumeSignals(text) {
  return NON_RESUME_SIGNALS.filter((pattern) => pattern.test(text)).length;
}

export function findResumeHeadings(text) {
  return RESUME_HEADINGS.filter((heading) => (
    new RegExp(`(?:^|\\n)\\s*(?:#+\\s*)?${heading.replace(/[-]/g, "\\-")}\\s*:?\\s*(?:\\n|$)`, "im").test(text)
  ));
}

export function validateResumeText(text) {
  const normalizedText = typeof text === "string" ? text.trim() : "";
  if (normalizedText.length < 80) {
    return { valid: false, error: "This file does not contain enough readable text to analyze as a resume." };
  }

  const headingsFound = findResumeHeadings(normalizedText);
  if (countNonResumeSignals(normalizedText) >= 2 && headingsFound.length < 2) {
    return { valid: false, error: "This looks like a bill, receipt, or another non-resume document. Upload a resume to get resume analysis." };
  }

  const hasContact = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(normalizedText)
    || /(?:\+?\d[\d\s().-]{8,}\d)/.test(normalizedText);
  const hasCareerContext = /\b(?:work experience|professional experience|employment history|worked as|work as|job title|responsibilities|internship|career objective|years of experience|professional summary)\b/i.test(normalizedText);

  if (headingsFound.length >= 2 || (headingsFound.length >= 1 && (hasContact || hasCareerContext))) {
    return { valid: true, error: "" };
  }

  return {
    valid: false,
    error: "This file does not look like a resume. Upload a resume with sections such as Experience, Education, Projects, or Skills.",
  };
}
