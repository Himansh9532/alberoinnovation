import { getPracticeHistory, normalizeEmail } from "../features/practice/services/practice-records.js";

/** Interview and assessment results saved on this device for `email` (case-insensitive), newest first. */
export function getDashboardActivity(email) {
  return getPracticeHistory(window.localStorage, email);
}

export function getCurrentUser() {
  try {
    const session = JSON.parse(window.localStorage.getItem("skillai-auth") || "null");
    return session && typeof session === "object" ? session : null;
  } catch {
    return null;
  }
}

export function getCurrentUserEmail() {
  return normalizeEmail(getCurrentUser()?.email);
}
