/**
 * Resume API calls (AI assistant, cloud resume sync) with friendly errors.
 * Users never see raw JSON-parse, Firebase or .env developer text.
 */
import { apiRequest } from "../../../services/api-client.js";

export const AI_SIGN_IN_MESSAGE = "Sign in with your Google or Microsoft account to use this AI feature. Demo accounts can use every non-AI resume tool.";

/** True when this account can call the signed-in API (AI, cloud sync, live jobs). */
export function canUseAccountFeatures(user) {
  return user?.authProvider === "firebase";
}

/**
 * Map any error (thrown or from an API payload) to { message, action }.
 * action: "signin" | "upgrade" | "retry" | null
 */
export function friendlyApiError(error, fallback = "Something went wrong. Please try again.") {
  const code = error?.code || "";
  const message = String(error?.message || "");
  if (code === "AUTH_REQUIRED" || code === "AUTH_INVALID" || code === "AUTH_FAILED" || error?.configMissing
    || /firebase|\.env|sign-in is not configured|social sign-in|id token|not signed in|please sign in/i.test(message)) {
    return { message: AI_SIGN_IN_MESSAGE, action: "signin" };
  }
  if (code === "QUOTA_EXHAUSTED" || error?.status === 402) {
    return { message: "You've used all the AI requests included in your plan for this month. Upgrade your plan, or wait — usage resets on the 1st of every month.", action: "upgrade" };
  }
  if (code === "RATE_LIMITED" || error?.status === 429) {
    return { message: "Too many requests in a short time. Please wait a minute and try again.", action: "retry" };
  }
  if (["AI_NOT_CONFIGURED", "AI_TEMPORARILY_UNAVAILABLE", "AI_PROVIDER_AUTH_FAILED", "AI_MODEL_INVALID", "ADZUNA_NOT_CONFIGURED"].includes(code) || error?.status === 503) {
    return { message: "This service is unavailable right now. Please try again later.", action: "retry" };
  }
  if (["AI_RESPONSE_INVALID", "AI_RESULT_INCOMPLETE"].includes(code)) {
    return { message: "The AI response was incomplete. Please try again.", action: "retry" };
  }
  if (error instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(message)) {
    return { message: "We couldn't reach the server. Check your connection and try again.", action: "retry" };
  }
  // Validation messages from our own API are written for users.
  if (code === "INVALID_REQUEST" && message && message.length < 200) return { message, action: null };
  return { message: fallback, action: "retry" };
}

async function readJson(response) {
  const type = response.headers?.get?.("content-type") || "";
  if (!/json/i.test(type)) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** Call the API and return the parsed JSON body, throwing errors with { code, status }. */
export async function apiJson(path, options) {
  const response = await apiRequest(path, options);
  const payload = await readJson(response);
  if (!response.ok || !payload) {
    throw Object.assign(new Error(payload?.error || "Request failed."), { code: payload?.code || "", status: response.status });
  }
  return payload;
}

export async function requestResumeAI(payload) {
  const result = await apiJson("/api/resume-assistant", { method: "POST", body: JSON.stringify(payload) });
  if (!result?.result || typeof result.result !== "object") {
    throw Object.assign(new Error("Incomplete AI result."), { code: "AI_RESULT_INCOMPLETE" });
  }
  return result.result;
}

export async function requestCloudResume(method, resumeText) {
  return apiJson("/api/users/resume", {
    method,
    ...(resumeText === undefined ? {} : { body: JSON.stringify({ resumeText }) }),
  });
}
