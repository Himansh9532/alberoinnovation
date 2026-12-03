// Plan gating and friendly errors for the AI paper helper. Pure functions, unit tested.

export const AI_PAPER_QUESTION_LIMIT = 3;

/**
 * Decides whether the AI paper helper can be used.
 * @param {object|null} user - session from `skillai-auth` ({ authProvider }).
 * @param {object|null} usage - GET /api/billing/usage result, or null if not loaded.
 * @param {"loading"|"loaded"|"error"} status
 */
export function getAiAccess(user, usage, status) {
  if (!user || user.authProvider !== "firebase") return { state: "locked", reason: "account" };
  if (status === "loading") return { state: "loading" };
  const research = usage?.usage?.research;
  if (status !== "loaded" || !research || !Number.isFinite(research.limit)) return { state: "available" };
  if (usage.plan === "free" || research.limit <= 0) return { state: "locked", reason: "plan" };
  if (research.used >= research.limit) return { state: "locked", reason: "quota", limit: research.limit };
  return { state: "available", remaining: research.limit - research.used, limit: research.limit };
}

export function getLockedMessage(access) {
  if (access.reason === "quota") {
    return `You've used all ${access.limit} AI paper requests on your plan this month. Your allowance resets on the 1st of every month, or you can upgrade for more.`;
  }
  if (access.reason === "account") {
    return "AI paper help is included in the Plus and Pro plans. Create an Albero Recruitment AI account and choose a plan to summarise papers and ask questions about them.";
  }
  return "AI paper help is included in the Plus and Pro plans (Plus: 10 and Pro: 30 paper requests a month).";
}

/** Safely reads a JSON body; returns {} for HTML error pages or empty bodies. */
export async function readJsonSafely(response) {
  const contentType = response.headers?.get?.("content-type") || "";
  if (!contentType.includes("application/json")) return {};
  try {
    const body = await response.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

/**
 * Maps a failed AI request to a student-facing message and an optional next step.
 * @returns {{ message: string, action: "signin"|"upgrade"|null }}
 */
export function describeAssistantError({ status = 0, code = "", message = "", thrown = null } = {}) {
  if (thrown) {
    if (thrown.code === "AUTH_REQUIRED" || /not configured|\.env|firebase/i.test(thrown.message || "")) {
      return { message: "Sign in to use this AI feature.", action: "signin" };
    }
    return { message: "We couldn't reach Albero Recruitment AI. Check your connection and try again.", action: null };
  }
  if (code === "AUTH_REQUIRED" || code === "AUTH_INVALID" || status === 401) {
    return { message: "Your sign-in has expired. Sign in again to use AI paper help.", action: "signin" };
  }
  if (code === "QUOTA_EXHAUSTED" || status === 402) {
    return { message: "You've used all AI paper requests on your plan this month. Upgrade for more, or wait until it resets on the 1st.", action: "upgrade" };
  }
  if (status === 429) return { message: "Too many AI requests. Please wait a minute and try again.", action: null };
  if (status === 400 && message) return { message, action: null };
  return { message: "AI paper help is temporarily unavailable. Please try again in a moment.", action: null };
}
