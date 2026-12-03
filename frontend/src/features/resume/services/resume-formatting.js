export function parseResumeContentLine(line, sectionKey = "") {
  const parts = [];
  const boldPattern = /\*\*([^*]+)\*\*|__([^_]+)__/g;
  let cursor = 0;
  let match;

  const addText = (text, bold = false) => {
    if (text) parts.push({ text, bold });
  };

  while ((match = boldPattern.exec(line))) {
    addText(line.slice(cursor, match.index));
    addText(match[1] || match[2], true);
    cursor = match.index + match[0].length;
  }
  addText(line.slice(cursor));

  if (sectionKey.toLowerCase().includes("skills") && !parts.some((part) => part.bold)) {
    const colonIndex = line.search(/[:：]/);
    if (colonIndex > 0 && colonIndex < 56) {
      return [
        { text: line.slice(0, colonIndex + 1), bold: true },
        { text: line.slice(colonIndex + 1) },
      ].filter((part) => part.text);
    }
  }

  return parts;
}

/** Safe link for a contact value, or "" when it is not a usable link. */
export function getResumeContactHref(key, value) {
  const contact = String(value || "").trim();
  if (!contact) return "";
  if (key === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) ? `mailto:${contact}` : "";
  if (key === "phone") {
    const phone = contact.replace(/[^\d+]/g, "");
    return phone.replace(/\D/g, "").length >= 8 ? `tel:${phone}` : "";
  }
  if (["linkedin", "github", "portfolio"].includes(key)) {
    try {
      const url = new URL(/^https?:\/\//i.test(contact) ? contact : `https://${contact}`);
      return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".") ? url.href : "";
    } catch {
      return "";
    }
  }
  return "";
}

const BULLET_MARKER = /^\s*[-•*–▪●]\s+/;

/** Split one content line into { bullet, left, right } (right = text after a tab, e.g. dates). */
export function splitResumeLine(line) {
  const bullet = BULLET_MARKER.test(line);
  const text = bullet ? line.replace(BULLET_MARKER, "") : line;
  const [left, ...rest] = text.split("\t");
  return { bullet, left, right: rest.join(" ").trim() };
}

/** "Priya Sharma" → "priya-sharma-resume.docx" */
export function resumeFileName(name, extension = "docx") {
  const slug = String(name || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${slug || "my"}-resume.${extension}`;
}
