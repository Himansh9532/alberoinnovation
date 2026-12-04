/**
 * Company career pages through the public job-board APIs that applicant-tracking
 * systems publish for exactly this purpose (no scraping, no credentials):
 *   Greenhouse  https://boards-api.greenhouse.io/v1/boards/{board}/jobs?content=true
 *   Lever       https://api.lever.co/v0/postings/{board}?mode=json
 *   Ashby       https://api.ashbyhq.com/posting-api/job-board/{board}?includeCompensation=true
 *
 * Boards are configured server-side with JOB_CAREER_BOARDS, a JSON array:
 *   [{"ats":"greenhouse","board":"examplecorp","company":"Example Corp"}, …]
 */
import { titleSimilarity } from "../../../../../shared/jobs/titles.js";
import { makeListing } from "../listing.js";
import { createCache, fetchJson, fulfilledOrThrow, settleAll, ConnectorError } from "./http.js";

const MAX_BOARDS = 40;
// Boards return every opening, so keep only same-role titles (0.85 same family, 0.92 contains, 1 exact).
// Adjacent families (0.6) are excluded here: the candidate's confirmed related titles already cover the adjacent roles they want.
const TITLE_THRESHOLD = 0.8;
const cache = createCache({ ttlMs: 30 * 60 * 1000, maxEntries: MAX_BOARDS * 2 });

function workModeFrom(value) {
  const text = String(value || "").toLowerCase().replace(/[\s_-]/g, "");
  if (text === "remote") return "remote";
  if (text === "hybrid") return "hybrid";
  if (text === "onsite") return "onsite";
  return null;
}

const PARSERS = {
  greenhouse: {
    url: (board) => `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`,
    parse(payload, { company, board }) {
      if (!Array.isArray(payload?.jobs)) throw new ConnectorError("Greenhouse returned an unexpected response.");
      return payload.jobs.map((job) => makeListing({
        source: "career-pages",
        sourceLabel: `${company} careers`,
        id: `greenhouse:${board}:${job.id}`,
        title: job.title,
        company,
        location: job.location?.name,
        url: job.absolute_url,
        description: job.content,
        date: job.updated_at,
        category: job.departments?.[0]?.name,
        tags: (job.departments || []).map((item) => item.name),
      }));
    },
  },
  lever: {
    url: (board) => `https://api.lever.co/v0/postings/${encodeURIComponent(board)}?mode=json`,
    parse(payload, { company, board }) {
      if (!Array.isArray(payload)) throw new ConnectorError("Lever returned an unexpected response.");
      return payload.map((job) => {
        const range = job.salaryRange;
        const inrYearly = range && range.currency === "INR" && /year/i.test(range.interval || "");
        const lists = (job.lists || []).map((item) => `${item.text}\n${item.content}`).join("\n");
        return makeListing({
          source: "career-pages",
          sourceLabel: `${company} careers`,
          id: `lever:${board}:${job.id}`,
          title: job.text,
          company,
          location: job.categories?.allLocations?.join(" / ") || job.categories?.location,
          url: job.hostedUrl,
          applyUrl: job.applyUrl,
          description: [job.descriptionPlain || job.description, lists, job.additionalPlain || job.additional].filter(Boolean).join("\n\n"),
          date: job.createdAt,
          employmentType: job.categories?.commitment || "",
          workMode: workModeFrom(job.workplaceType),
          salaryMin: inrYearly ? range.min : null,
          salaryMax: inrYearly ? range.max : null,
          salaryText: range && !inrYearly && range.min ? `${range.currency} ${range.min}–${range.max} ${String(range.interval || "").replace(/-/g, " ")}` : "",
          category: job.categories?.team || job.categories?.department,
          tags: [job.categories?.department, job.categories?.team].filter(Boolean),
        });
      });
    },
  },
  ashby: {
    url: (board) => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`,
    parse(payload, { company, board }) {
      if (!Array.isArray(payload?.jobs)) throw new ConnectorError("Ashby returned an unexpected response.");
      return payload.jobs.filter((job) => job.isListed !== false).map((job) => makeListing({
        source: "career-pages",
        sourceLabel: `${company} careers`,
        id: `ashby:${board}:${job.id}`,
        title: job.title,
        company,
        location: [job.location, ...(job.secondaryLocations || []).map((item) => item.location)].filter(Boolean).join(" / "),
        url: job.jobUrl,
        applyUrl: job.applyUrl,
        description: job.descriptionPlain || job.descriptionHtml,
        date: job.publishedAt,
        employmentType: job.employmentType || "",
        workMode: workModeFrom(job.workplaceType) || (job.isRemote ? "remote" : null),
        salaryText: job.compensation?.compensationTierSummary || "",
        category: job.department || job.team,
        tags: [job.department, job.team].filter(Boolean),
      }));
    },
  },
};

/** Parse and validate JOB_CAREER_BOARDS. Invalid entries are skipped. */
export function parseCareerBoards(value) {
  let list;
  try {
    list = typeof value === "string" && value.trim() ? JSON.parse(value) : [];
  } catch {
    console.error("JOB_CAREER_BOARDS is not valid JSON; career-page sources are disabled.");
    return [];
  }
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    const ats = String(item?.ats || "").toLowerCase();
    const board = String(item?.board || "").trim();
    const company = String(item?.company || board).trim().slice(0, 120);
    if (!PARSERS[ats] || !/^[A-Za-z0-9._-]{1,80}$/.test(board)) return [];
    return [{ ats, board, company }];
  }).slice(0, MAX_BOARDS);
}

export const careerPagesConnector = {
  id: "career-pages",
  label: "Company career pages",
  kind: "career-pages",
  homepage: "",
  description: "Openings published directly by employers through their applicant-tracking system's public job board (Greenhouse, Lever, Ashby).",
  attribution: "Listings from each employer's own careers page",
  isConfigured: (env) => parseCareerBoards(env.JOB_CAREER_BOARDS).length > 0,
  boards: (env) => parseCareerBoards(env.JOB_CAREER_BOARDS),

  async search({ titles, matchTitles }, { env, fetchImpl = fetch, refresh = false }) {
    const wanted = matchTitles?.length ? matchTitles : titles;
    const boards = parseCareerBoards(env.JOB_CAREER_BOARDS);
    const tasks = boards.map((board) => () => cache.get(`${board.ats}:${board.board}`, async () => {
      // Whole-board downloads can be large (hundreds of openings with full descriptions).
      const payload = await fetchJson(PARSERS[board.ats].url(board.board), { fetchImpl, timeoutMs: 18000 });
      return PARSERS[board.ats].parse(payload, board).filter(Boolean);
    }, { refresh }));
    const lists = fulfilledOrThrow(await settleAll(tasks, 8));
    // Boards return every opening; keep the ones matching any of the candidate's confirmed titles.
    const jobs = lists.flat().filter((job) => wanted.some((title) => titleSimilarity(job.title, title) >= TITLE_THRESHOLD));
    return { jobs, requests: tasks.length };
  },

  resetCache: () => cache.clear(),
};
