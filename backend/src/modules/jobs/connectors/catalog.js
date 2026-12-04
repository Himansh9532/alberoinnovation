/**
 * Every job source the product knows about. Live connectors fetch listings;
 * "unavailable" entries are platforms with no public job-search API for
 * third-party candidate tools. They are shown with that status and an
 * alternative instead of being scraped. To add a partner integration later,
 * write a connector with the interface in ./http.js and register it here.
 */
import { adzunaConnector } from "./adzuna.js";
import { careerPagesConnector } from "./career-pages.js";
import { joobleConnector } from "./jooble.js";
import { remotiveConnector } from "./remotive.js";

export const LIVE_CONNECTORS = [adzunaConnector, joobleConnector, careerPagesConnector, remotiveConnector];

const ALTERNATIVES = ["adzuna", "jooble", "career-pages"];

export const UNAVAILABLE_SOURCES = [
  { id: "linkedin", label: "LinkedIn", homepage: "https://www.linkedin.com/jobs/", reason: "LinkedIn's job APIs are limited to approved Talent Solutions / ATS partners. Signing in with your LinkedIn password or scraping is not allowed." },
  { id: "naukri", label: "Naukri", homepage: "https://www.naukri.com/", reason: "Naukri has no public job-search API for third-party candidate tools." },
  { id: "indeed", label: "Indeed", homepage: "https://in.indeed.com/", reason: "Indeed's publisher job-search API is closed to new integrations." },
  { id: "foundit", label: "Foundit", homepage: "https://www.foundit.in/", reason: "Foundit has no public job-search API." },
  { id: "apna", label: "Apna", homepage: "https://apna.co/", reason: "Apna has no public job-search API." },
  { id: "wellfound", label: "Wellfound", homepage: "https://wellfound.com/", reason: "Wellfound has no public job-search API. Many startups it lists publish openings on Greenhouse, Lever or Ashby boards, which the career-pages source can include." },
  { id: "internshala", label: "Internshala", homepage: "https://internshala.com/", reason: "Internshala has no public job-search API." },
].map((source) => ({ ...source, kind: "job-board", alternatives: ALTERNATIVES }));

export function liveConnector(id) {
  return LIVE_CONNECTORS.find((connector) => connector.id === id) || null;
}

export const ALL_SOURCE_IDS = [...LIVE_CONNECTORS.map((connector) => connector.id), ...UNAVAILABLE_SOURCES.map((source) => source.id)];
