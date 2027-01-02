/**
 * Interview preparation sheet for one job, built from an analyzeAts() result.
 * Only uses what is in the job description and the resume, so there is nothing to verify or pay for.
 */
const HOW_TO_PREPARE = {
  matched: (term) => `Tell me about a time you used ${term}. What did you do, and what changed because of it?`,
  related: (term, relatedTo) => `You have worked with ${relatedTo.join(", ")}. How would you get up to speed with ${term}?`,
  missing: (term) => `This role needs ${term}. What do you know about it so far?`,
};

const TIER_ORDER = { required: 0, important: 1, preferred: 2 };
const byImportance = (first, second) => (TIER_ORDER[first.tier] ?? 3) - (TIER_ORDER[second.tier] ?? 3);

/** @returns {null | { title, strengths, gaps, opening, closing }} where strengths and gaps are [{ term, tier, question, advice }] */
export function buildInterviewPrep(result, company = "") {
  if (!result?.hasJobDescription) return null;
  const hard = [...(result.keywords?.hard || [])].sort(byImportance);
  const title = result.job?.title || "this role";
  const where = company ? `${title} at ${company}` : title;
  return {
    title,
    strengths: hard.filter((item) => item.status === "matched").slice(0, 5).map((item) => ({
      term: item.term,
      tier: item.tier,
      question: HOW_TO_PREPARE.matched(item.term),
      advice: item.inContext === false
        ? "Your resume only lists this. Choose one project or task that proves it."
        : "Your resume shows this in use. Have the numbers and your own part ready.",
    })),
    gaps: hard.filter((item) => item.status !== "matched").slice(0, 5).map((item) => ({
      term: item.term,
      tier: item.tier,
      question: item.status === "related" ? HOW_TO_PREPARE.related(item.term, item.relatedTo || []) : HOW_TO_PREPARE.missing(item.term),
      advice: item.status === "related"
        ? "Explain what carries over, then what you would still need to learn."
        : "Revise the basics. Be honest about your level, and say how you are learning it.",
    })),
    opening: [
      `Introduce yourself in a minute, as someone applying for ${where}.`,
      `Why do you want to work ${company ? `at ${company}` : "here"}, and why this role?`,
      "Walk me through the project you are proudest of.",
    ],
    closing: [
      "What would a good first three months look like in this role?",
      "How does the team review work and give feedback to new joiners?",
    ],
  };
}
