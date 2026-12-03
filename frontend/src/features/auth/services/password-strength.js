export const MIN_PASSWORD_LENGTH = 8;

/**
 * A simple, explainable strength hint (not a security guarantee).
 * score 0 = empty, 1 = too short, 2 = weak, 3 = good, 4 = strong.
 */
export function getPasswordStrength(password = "") {
  if (!password) return { score: 0, label: "", hint: `Use at least ${MIN_PASSWORD_LENGTH} characters.` };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { score: 1, label: "Too short", hint: `Add ${MIN_PASSWORD_LENGTH - password.length} more character${MIN_PASSWORD_LENGTH - password.length === 1 ? "" : "s"}.` };
  }
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password)).length;
  const repetitive = /^(.)\1+$/.test(password) || /^(?:0123|1234|password|qwerty)/i.test(password);
  if (repetitive || variety <= 1) {
    return { score: 2, label: "Weak", hint: "Mix upper and lower case letters, numbers, or symbols." };
  }
  if (password.length >= 12 && variety >= 3) {
    return { score: 4, label: "Strong", hint: "Good password." };
  }
  return { score: 3, label: "Good", hint: "Longer passwords (12+ characters) are even safer." };
}
