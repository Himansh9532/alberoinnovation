const ATS_LAST_CHECK_KEY = "skillai-ats-last-check";

/** Remembers the latest check so the dashboard can show it and suggest the next step. */
export function recordAtsCheck(user, result, jobTitle = "") {
  if (!user) return;
  try {
    window.localStorage.setItem(`${ATS_LAST_CHECK_KEY}:${encodeURIComponent(String(user.id ?? "anonymous"))}`, JSON.stringify({
      score: result.score,
      jobTitle: result.job?.title || jobTitle,
      checkedAt: new Date().toISOString(),
    }));
  } catch {
    // Storage full or blocked: the report still shows.
  }
}
