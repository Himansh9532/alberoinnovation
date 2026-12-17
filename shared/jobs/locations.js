/**
 * Location normalisation for job discovery: free-text job locations and
 * candidate preferences map onto one vocabulary so "Gurgaon", "Gurugram,
 * Haryana" and "Delhi NCR" compare correctly. Pure functions (tested in Node).
 *
 * Preference ids: "city:Bengaluru", "region:delhi-ncr", "state:Karnataka",
 * "country:India", "remote:india", "remote:worldwide".
 */

const CITY_DATA = [
  ["Bengaluru", "Karnataka", ["bengaluru", "bangalore", "blr"]],
  ["Mumbai", "Maharashtra", ["mumbai", "bombay", "navi mumbai", "thane"]],
  ["Delhi", "Delhi", ["delhi", "new delhi"]],
  ["Gurugram", "Haryana", ["gurugram", "gurgaon"]],
  ["Noida", "Uttar Pradesh", ["noida", "greater noida"]],
  ["Ghaziabad", "Uttar Pradesh", ["ghaziabad"]],
  ["Faridabad", "Haryana", ["faridabad"]],
  ["Hyderabad", "Telangana", ["hyderabad", "secunderabad"]],
  ["Pune", "Maharashtra", ["pune"]],
  ["Chennai", "Tamil Nadu", ["chennai", "madras"]],
  ["Kolkata", "West Bengal", ["kolkata", "calcutta"]],
  ["Ahmedabad", "Gujarat", ["ahmedabad"]],
  ["Jaipur", "Rajasthan", ["jaipur"]],
  ["Chandigarh", "Chandigarh", ["chandigarh"]],
  ["Mohali", "Punjab", ["mohali"]],
  ["Kochi", "Kerala", ["kochi", "cochin", "ernakulam"]],
  ["Thiruvananthapuram", "Kerala", ["thiruvananthapuram", "trivandrum", "technopark"]],
  ["Coimbatore", "Tamil Nadu", ["coimbatore"]],
  ["Indore", "Madhya Pradesh", ["indore"]],
  ["Bhopal", "Madhya Pradesh", ["bhopal"]],
  ["Lucknow", "Uttar Pradesh", ["lucknow"]],
  ["Bhubaneswar", "Odisha", ["bhubaneswar"]],
  ["Nagpur", "Maharashtra", ["nagpur"]],
  ["Visakhapatnam", "Andhra Pradesh", ["visakhapatnam", "vizag"]],
  ["Mysuru", "Karnataka", ["mysuru", "mysore"]],
  ["Surat", "Gujarat", ["surat"]],
  ["Vadodara", "Gujarat", ["vadodara", "baroda"]],
  ["Patna", "Bihar", ["patna"]],
  ["Dehradun", "Uttarakhand", ["dehradun"]],
];

export const CITIES = CITY_DATA.map(([city, state, aliases]) => ({ city, state, aliases }));

export const REGIONS = {
  "delhi-ncr": { label: "Delhi NCR", cities: ["Delhi", "Gurugram", "Noida", "Ghaziabad", "Faridabad"], aliases: ["delhi ncr", "delhi/ncr", "ncr", "national capital region"] },
};

/** All Indian states and union territories, so listings that only name a state are still recognised as India. */
export const STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

const COUNTRY_WORDS = {
  India: ["india", "bharat"],
  "United States": ["united states", "usa", "u.s.", "us only", "us-only"],
  "United Kingdom": ["united kingdom", "uk only", "england"],
  Europe: ["europe", "emea", "eu only"],
  Canada: ["canada"],
  Germany: ["germany", "deutschland"],
  Singapore: ["singapore"],
  UAE: ["uae", "dubai", "abu dhabi", "united arab emirates"],
};

export const LOCATION_OPTIONS = [
  { id: "country:India", label: "Anywhere in India" },
  { id: "remote:india", label: "Remote — India" },
  { id: "remote:worldwide", label: "Remote — Worldwide" },
  { id: "region:delhi-ncr", label: "Delhi NCR" },
  ...CITIES.map(({ city, state }) => ({ id: `city:${city}`, label: city, group: state })),
  ...STATES.map((state) => ({ id: `state:${state}`, label: `${state} (state)` })),
];

const OPTION_LABELS = new Map(LOCATION_OPTIONS.map((option) => [option.id, option.label]));

export function locationLabel(id) {
  return OPTION_LABELS.get(id) || String(id || "").replace(/^[a-z]+:/, "");
}

export function isValidLocationId(id) {
  return OPTION_LABELS.has(id);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsPhrase(text, phrase) {
  return new RegExp(`(^|[^a-z])${escapeRegExp(phrase)}([^a-z]|$)`, "i").test(text);
}

const REMOTE_PATTERN = /\b(remote|work from home|wfh|work[-\s]from[-\s]anywhere|anywhere in the world|distributed|telecommute)\b/i;
const HYBRID_PATTERN = /\bhybrid\b/i;
const ONSITE_PATTERN = /\b(on[-\s]?site|in[-\s]office|work from office|wfo)\b/i;

/**
 * Work mode stated by a listing: "remote" | "hybrid" | "onsite" | null.
 * null means the listing does not say; it is never guessed.
 */
export function detectWorkMode(...texts) {
  const text = texts.filter(Boolean).join(" \n ");
  if (HYBRID_PATTERN.test(text)) return "hybrid";
  if (REMOTE_PATTERN.test(text)) return "remote";
  if (ONSITE_PATTERN.test(text)) return "onsite";
  return null;
}

const STATED_MODE = [
  /\b(?:work(?:place)?[\s-]*(?:mode|type|model|arrangement|location)|job type|location type|remote status)\s*[:\-–]\s*(fully remote|remote|hybrid|on[\s-]?site|in[\s-]office|work from office|work from home)/i,
  /\b(?:this|the)\s+(?:role|position|job|opening)\s+is\s+(?:a\s+)?(?:fully\s+|100%\s+|completely\s+)?(remote|hybrid|on[\s-]?site|in[\s-]office)\b/i,
];

/**
 * Work mode from a job description, only when it is stated explicitly
 * ("Work mode: Hybrid", "This role is fully remote"). Descriptions mention
 * "remote" in many other ways ("remote-first culture", "not a remote role"),
 * so a bare mention is never used.
 */
export function detectStatedWorkMode(description) {
  const text = String(description || "");
  for (const pattern of STATED_MODE) {
    const match = text.match(pattern);
    if (match) return detectWorkMode(match[1]) || (/home/i.test(match[1]) ? "remote" : null);
  }
  return null;
}

/**
 * Normalise a free-text location ("Gurgaon, Haryana", "Remote - India", "Bangalore/Pune").
 * @returns {{ cities: string[], states: string[], countries: string[], remote: boolean, label: string }}
 */
export function normalizeLocation(raw) {
  const text = String(raw || "").toLowerCase().replace(/\s+/g, " ").trim();
  const cities = [];
  const states = new Set();
  for (const { city, state, aliases } of CITIES) {
    if (aliases.some((alias) => containsPhrase(text, alias))) {
      cities.push(city);
      states.add(state);
    }
  }
  for (const region of Object.values(REGIONS)) {
    if (region.aliases.some((alias) => containsPhrase(text, alias))) {
      for (const city of region.cities) if (!cities.includes(city)) cities.push(city);
      for (const city of region.cities) states.add(CITIES.find((item) => item.city === city).state);
    }
  }
  for (const state of STATES) if (containsPhrase(text, state.toLowerCase())) states.add(state);
  const countries = Object.entries(COUNTRY_WORDS).filter(([, words]) => words.some((word) => containsPhrase(text, word))).map(([country]) => country);
  if ((cities.length || states.size) && !countries.includes("India")) countries.push("India");
  const remote = REMOTE_PATTERN.test(text) || /\b(worldwide|global|anywhere)\b/.test(text);
  const label = cities.length ? cities.join(", ") : states.size ? [...states].join(", ") : countries.length ? countries.join(", ") : remote ? "Remote" : String(raw || "").trim();
  return { cities, states: [...states], countries, remote, label };
}

// Regions that include India. Used only for remote eligibility: an on-site "Singapore, Asia" role is not in India.
const INDIA_REGIONS = /\b(apac|asia[\s-]?pacific|south asia|asia)\b/i;

// Words in a remote listing's location that don't name a place.
const PLACELESS_WORDS = /\b(remote|work(ing)?[-\s]from[-\s](home|anywhere)|wfh|anywhere|in the world|worldwide|global|globally|distributed|telecommute|home[-\s]based|flexible|fully|only|hybrid|location|multiple locations|full[-\s]time|or|and)\b/gi;

/** True when a remote listing is open to candidates in India (or anywhere). A place we don't recognise ("Remote - California") is not. */
export function remoteOpenToIndia(countries, rawLocation) {
  const text = String(rawLocation || "");
  if (countries.includes("India") || INDIA_REGIONS.test(text)) return true;
  return !countries.length && !/\p{L}/u.test(text.replace(PLACELESS_WORDS, " "));
}

/**
 * Compare a job's location and work mode with the candidate's preferred locations.
 * @returns {{ status: "match"|"nearby"|"remote"|"mismatch"|"unknown", value: number|null, detail: string }}
 */
export function compareLocation(job, preferredIds = []) {
  const prefs = (preferredIds || []).filter(isValidLocationId);
  if (!prefs.length) return { status: "unknown", value: null, detail: "No preferred locations set." };
  const location = normalizeLocation(job.location);
  // Sources that only search India (e.g. Adzuna India) set job.country, so small towns we don't list still count as India.
  const countries = location.countries.length ? location.countries : job.country ? [job.country] : [];
  const workMode = job.workMode || detectWorkMode(job.title, job.location);
  const isRemote = workMode === "remote" || (location.remote && !location.cities.length);

  if (isRemote) {
    if (prefs.includes("remote:worldwide")) return { status: "remote", value: 1, detail: "Remote role, and you accept remote work worldwide." };
    if (prefs.includes("remote:india") && remoteOpenToIndia(countries, job.location)) return { status: "remote", value: 1, detail: "Remote role open to candidates in India." };
    if (prefs.includes("remote:india")) return { status: "mismatch", value: 0.2, detail: `Remote, but limited to ${countries.join(", ") || String(job.location).trim()}.` };
  }

  const wantedCities = new Set();
  const wantedStates = new Set();
  for (const id of prefs) {
    const [kind, value] = id.split(/:(.+)/);
    if (kind === "city") wantedCities.add(value);
    if (kind === "region") for (const city of REGIONS[value]?.cities || []) wantedCities.add(city);
    if (kind === "state") wantedStates.add(value);
  }
  const cityHit = location.cities.find((city) => wantedCities.has(city));
  if (cityHit) return { status: "match", value: 1, detail: `In ${cityHit}, one of your preferred locations.` };
  const stateHit = location.states.find((state) => wantedStates.has(state));
  if (stateHit) return { status: "match", value: 1, detail: `In ${stateHit}, one of your preferred states.` };

  if (prefs.includes("country:India") && countries.includes("India")) return { status: "match", value: 0.9, detail: "In India; you're open to anywhere in India." };

  const preferredStates = new Set([...wantedCities].map((city) => CITIES.find((item) => item.city === city)?.state).filter(Boolean));
  const nearby = location.states.find((state) => preferredStates.has(state));
  if (nearby) return { status: "nearby", value: 0.55, detail: `In ${location.label}, same state as a preferred city (${nearby}).` };

  const rawLocation = String(job.location || "").trim();
  if (!rawLocation && !isRemote) return { status: "unknown", value: null, detail: "The listing does not state a location." };
  // An unrecognised place could still be a small Indian town, so only "Anywhere in India" stays undecided.
  if (!location.cities.length && !location.states.length && !countries.length && !isRemote && prefs.includes("country:India")) {
    return { status: "unknown", value: null, detail: `Couldn't tell whether ${rawLocation} is in India.` };
  }
  return { status: "mismatch", value: 0, detail: `${location.label || rawLocation || "This location"} is outside your preferred locations.` };
}

/** Search strings for job-board "where" parameters, most specific first. */
export function searchLocationsFor(preferredIds = [], max = 2) {
  const out = [];
  for (const id of preferredIds || []) {
    const [kind, value] = String(id).split(/:(.+)/);
    if (kind === "city") out.push(value);
    else if (kind === "region" && REGIONS[value]) out.push(REGIONS[value].cities[0]);
    else if (kind === "state") out.push(value);
  }
  const unique = [...new Set(out)].slice(0, max);
  return unique.length ? unique : [""];
}
