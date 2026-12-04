/**
 * Match-score weights. The backend can override them with the JOB_MATCH_WEIGHTS
 * environment variable, e.g. {"title":30,"skills":30,"experience":15,"location":15,"education":5,"industry":5}.
 * Any valid override is rescaled to total 100; an invalid one falls back to the defaults.
 */
export const DEFAULT_MATCH_WEIGHTS = Object.freeze({
  title: 25,
  skills: 25,
  experience: 20,
  location: 15,
  education: 10,
  industry: 5,
});

export const MATCH_CRITERIA = Object.freeze(Object.keys(DEFAULT_MATCH_WEIGHTS));

/** @param {string|object|undefined} override */
export function resolveMatchWeights(override) {
  let value = override;
  if (typeof value === "string") {
    if (!value.trim()) return { ...DEFAULT_MATCH_WEIGHTS };
    try {
      value = JSON.parse(value);
    } catch {
      return { ...DEFAULT_MATCH_WEIGHTS };
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ...DEFAULT_MATCH_WEIGHTS };
  const merged = { ...DEFAULT_MATCH_WEIGHTS };
  for (const [key, weight] of Object.entries(value)) {
    if (!MATCH_CRITERIA.includes(key)) return { ...DEFAULT_MATCH_WEIGHTS };
    const number = Number(weight);
    if (!Number.isFinite(number) || number < 0) return { ...DEFAULT_MATCH_WEIGHTS };
    merged[key] = number;
  }
  const total = Object.values(merged).reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) return { ...DEFAULT_MATCH_WEIGHTS };
  return Object.fromEntries(MATCH_CRITERIA.map((key) => [key, Math.round((merged[key] / total) * 1000) / 10]));
}
