/**
 * Remembers practice choices (branch, course, domain, round, interviewer, length) so the interview and
 * assessment set-up screens never ask the same question twice. Stored per account in this browser.
 */
const keyFor = (email) => `skillai-practice-setup:${encodeURIComponent(email || "anonymous")}`;
const FIELDS = ["branch", "course", "domain", "roundType", "interviewerId", "duration", "candidateName"];

export function loadPracticeSetup(storage, email) {
  try {
    const value = JSON.parse(storage?.getItem(keyFor(email)) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

export function savePracticeSetup(storage, email, patch) {
  const next = { ...loadPracticeSetup(storage, email) };
  for (const field of FIELDS) if (patch[field]) next[field] = patch[field];
  // A remembered course only makes sense within its own branch.
  if (patch.branch && !patch.course && patch.branch !== loadPracticeSetup(storage, email).branch) delete next.course;
  try {
    storage?.setItem(keyFor(email), JSON.stringify(next));
  } catch {
    // Remembering choices is a convenience only.
  }
}

/**
 * Where the set-up starts: the link that opened it, then the last choice, then the resume.
 * Values that are no longer in the catalogue are ignored.
 * @returns {{ branch, course, domain, source: "link" | "last" | "resume" | "" }}
 */
export function resolveStudyPath({ link, last, suggestion, paths }) {
  for (const [source, value] of [["link", link], ["last", last], ["resume", suggestion]]) {
    const path = value?.branch && Object.hasOwn(paths, value.branch) ? paths[value.branch] : null;
    if (!path) continue;
    const course = [source === "link" ? "" : value.course, last?.branch === value.branch ? last.course : "", suggestion?.branch === value.branch ? suggestion.course : ""]
      .find((item) => path.courses.includes(item)) || path.courses[0] || "";
    return { branch: value.branch, course, domain: path.domains.includes(value.domain) ? value.domain : path.domains[0] || "", source };
  }
  return { branch: "", course: "", domain: "", source: "" };
}
