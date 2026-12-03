/**
 * Opt-in tailoring helpers. Nothing is ever added to a resume unless the user
 * ticks "I have this skill".
 */
import { isLikelySectionHeading, normalizeHeading, SECTION_HEADINGS } from "./resume-analysis.js";

const SKILL_HEADINGS = new Set([...SECTION_HEADINGS.skills, "skill set", "skills & tools", "skills and tools", "tech stack"]);

function hasTerm(text, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9+#])${escaped}(?=$|[^a-z0-9+#])`, "i").test(text);
}

/**
 * Add the skills the user confirmed to the Skills section of a resume text.
 * Skills already present are skipped. Creates a Skills section if none exists.
 * @returns {{ text: string, added: string[] }}
 */
export function addConfirmedSkills(resumeText, confirmedSkills) {
  const text = String(resumeText || "");
  const added = [...new Set((confirmedSkills || []).map((skill) => String(skill).trim()).filter(Boolean))]
    .filter((skill) => !hasTerm(text, skill));
  if (!added.length) return { text, added: [] };

  const lines = text.split(/\r?\n/);
  const skillsIndex = lines.findIndex((line) => SKILL_HEADINGS.has(normalizeHeading(line)));
  const addition = `Additional: ${added.join(", ")}`;
  if (skillsIndex >= 0) {
    let insertAt = lines.length;
    for (let index = skillsIndex + 1; index < lines.length; index += 1) {
      if (isLikelySectionHeading(lines[index])) {
        insertAt = index;
        break;
      }
    }
    while (insertAt > skillsIndex + 1 && !lines[insertAt - 1].trim()) insertAt -= 1;
    lines.splice(insertAt, 0, addition);
  } else {
    let insertAt = lines.findIndex((line, index) => index > 0 && isLikelySectionHeading(line));
    if (insertAt < 0) insertAt = lines.length;
    const block = ["Skills", added.join(", ")];
    if (insertAt > 0 && lines[insertAt - 1]?.trim()) block.unshift("");
    if (insertAt < lines.length) block.push("");
    lines.splice(insertAt, 0, ...block);
  }
  return { text: lines.join("\n").trim(), added };
}
