const MESSAGES = {
  "auth/invalid-credential": "Email or password is incorrect. Check your details and try again.",
  "auth/invalid-login-credentials": "Email or password is incorrect. Check your details and try again.",
  "auth/wrong-password": "Email or password is incorrect. Check your details and try again.",
  "auth/user-not-found": "Email or password is incorrect. Check your details and try again.",
  "auth/email-already-in-use": "An account with this email already exists. Sign in instead.",
  "auth/weak-password": "Choose a stronger password with at least 8 characters.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/missing-email": "Enter your email address first.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "We couldn't reach the sign-in service. Check your connection and try again.",
  "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups for this site and try again.",
  "auth/account-exists-with-different-credential": "This email already uses a different sign-in method. Sign in the way you signed up.",
  "auth/user-disabled": "This account has been disabled. Contact us for help.",
  "auth/unauthorized-domain": "This sign-in option isn't available on this web address. Try email and password, or contact us.",
  "auth/operation-not-allowed": "This sign-in option isn't available right now. Try email and password, or contact us.",
  "auth/configuration-not-found": "This sign-in option isn't available right now. Try email and password, or contact us.",
};

/**
 * Maps Firebase/auth errors to friendly copy. Never returns raw "Firebase: Error (auth/...)" text.
 * Errors created by our own code (local accounts) already have friendly messages and are passed through.
 */
export function friendlyAuthError(error, fallback = "Sign in could not be completed. Please try again.") {
  const code = typeof error?.code === "string" ? error.code : "";
  if (MESSAGES[code]) return MESSAGES[code];
  const message = typeof error?.message === "string" ? error.message.trim() : "";
  if (!message || /firebase|auth\/|\.env|api[_ ]?key|json|unexpected (end|token)|failed to (fetch|execute)|networkerror|load failed/i.test(message) || code.startsWith("auth/")) return fallback;
  return message;
}
