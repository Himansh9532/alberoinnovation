import { apiRequest } from "../../../services/api-client.js";

export const SIGN_IN_MESSAGE = "Sign in with your Albero Recruitment AI account to use this AI feature.";
const NETWORK_MESSAGE = "We couldn't reach Albero Recruitment AI. Check your internet connection and try again.";
const TIMEOUT_MESSAGE = "This is taking longer than usual, so we stopped waiting. Please try again in a moment.";
const CANCELLED_MESSAGE = "Cancelled. Nothing else was sent.";
const GENERIC_MESSAGE = "Something went wrong. Please try again.";

/** Parses a JSON body without throwing (e.g. when a proxy returns an HTML error page). */
export async function readJsonResponse(response) {
  const contentType = response?.headers?.get?.("content-type") || "";
  if (contentType && !contentType.includes("json")) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function looksLikeDeveloperText(message) {
  return /firebase|\.env|api key|environment|undefined|failed to execute|unexpected token|json|stack|configur/i.test(message);
}

/** Maps a thrown error or an API error payload to `{ code, message }` that is safe to show. */
export function toFriendlyPracticeError(source, status = 0) {
  const code = source?.code || "";
  const message = typeof source?.message === "string" ? source.message : typeof source?.error === "string" ? source.error : "";
  if (code === "QUOTA_EXHAUSTED") return { code, message: message || "You've used the practice included in your plan." };
  if (code === "AUTH_REQUIRED" || code === "AUTH_INVALID" || status === 401 || /sign-in is not configured|sign in/i.test(message)) {
    return { code: "AUTH_REQUIRED", message: code === "AUTH_INVALID" && message ? message : SIGN_IN_MESSAGE };
  }
  if (source?.name === "TimeoutError" || code === "TIMEOUT") return { code: "TIMEOUT", message: TIMEOUT_MESSAGE };
  if (source?.name === "AbortError" || code === "CANCELLED") return { code: "CANCELLED", message: CANCELLED_MESSAGE };
  if (source instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(message)) return { code: "NETWORK", message: NETWORK_MESSAGE };
  if (status === 404 || (status === 502 && !message)) return { code: code || "UNAVAILABLE", message: "AI practice is temporarily unavailable. Please try again later." };
  if (!message || looksLikeDeveloperText(message)) return { code: code || "UNKNOWN", message: GENERIC_MESSAGE };
  return { code, message };
}

/**
 * POSTs to a practice endpoint with a client-side timeout and optional cancel signal.
 * Never throws: resolves to `{ ok, status, data, code, error }`.
 */
export async function postPractice(path, body, { signal, timeoutMs = 40000, token } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onCancel = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onCancel, { once: true });
  }

  try {
    const response = await apiRequest(path, { method: "POST", body: JSON.stringify(body), signal: controller.signal, ...(token ? { token } : {}) });
    const data = await readJsonResponse(response);
    if (response.ok && data) return { ok: true, status: response.status, data, code: "", error: "" };
    const friendly = toFriendlyPracticeError(data || {}, response.status);
    return { ok: false, status: response.status, data, ...friendly, error: friendly.message };
  } catch (error) {
    const friendly = timedOut
      ? { code: "TIMEOUT", message: TIMEOUT_MESSAGE }
      : controller.signal.aborted
        ? { code: "CANCELLED", message: CANCELLED_MESSAGE }
        : toFriendlyPracticeError(error);
    return { ok: false, status: 0, data: null, ...friendly, error: friendly.message };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.("abort", onCancel);
  }
}

/** Plan credits for the signed-in Firebase user, or null when unavailable (demo/local accounts). */
export async function fetchPlanUsage({ token } = {}) {
  try {
    const response = await apiRequest("/api/billing/usage", token ? { token } : {});
    const data = await readJsonResponse(response);
    return response.ok && data?.usage ? data : null;
  } catch {
    return null;
  }
}

/** Human summary of the credits left for a feature ("interviews" | "assessments"). */
export function describeCredits(usage, feature) {
  const entry = usage?.usage?.[feature];
  if (!entry || !Number.isFinite(entry.limit)) return "";
  const noun = feature === "interviews" ? "interview" : "assessment";
  if (usage.plan === "free") {
    return usage.freeUsed
      ? "Your free practice session has been used. Upgrade to Plus or Pro for more."
      : `Free plan: 1 practice session included (an interview or an assessment).`;
  }
  const left = Math.max(0, entry.limit - entry.used);
  return `${left} of ${entry.limit} ${noun}${entry.limit === 1 ? "" : "s"} left this month · resets on the 1st of every month.`;
}
