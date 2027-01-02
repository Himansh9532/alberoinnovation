# AI Job Discovery — architecture assessment and design

Status: **implemented (increments 1–5)**; application management is partly implemented (save, external apply, status tracking) because the brief was cut off partway through Phase 7. This document records the Phase 1 audit, the design as built, and what remains.

## 1. What exists today

| Area | Current implementation | Where |
| --- | --- | --- |
| Frontend | React 18 + Vite + React Router; lazy feature modules; lucide icons; plain CSS with design tokens (no Tailwind/shadcn) | `frontend/src/App.jsx`, `frontend/src/features/*`, `frontend/src/styles/design-tokens.css` |
| Backend | Node 22 ESM handlers, no framework; one route registry shared by a local HTTP server and one AWS Lambda | `backend/src/routes.js`, `http-server.js`, `lambda.js` |
| Deploy | SAM: S3 + CloudFront frontend; API Gateway HTTP API → single `BackendFunction`. **Every new route needs an `HttpApi` event in `template.yaml`.** | `template.yaml`, `.github/workflows/deploy.yml` |
| Auth | Firebase Auth in the browser; backend verifies ID tokens with `authenticateRequest` / `verifyFirebaseRequest`. Demo/local accounts cannot call account APIs (`canUseAccountFeatures`). | `backend/src/modules/billing/billing-api.js`, `frontend/src/features/auth/services/` |
| Data | Firestore via Firebase Admin only; client rules deny everything. `users/{uid}` profile metadata, `users/{uid}/resumes/current` resume **text** (≤100 KB). | `firestore.rules`, `backend/src/modules/users/` |
| Resume upload and parsing | Done **in the browser**: PDF/DOCX → text (`resume-extract.js`), then the shared rule-based ATS engine (`analyzeAts`) derives contact details, skills (taxonomy with related-skill groups), years of experience from dated roles, degree level/field, CGPA, graduation year and certifications. The original file is never stored. | `frontend/src/features/resume/services/resume-extract.js`, `shared/ats/` |
| AI | Gemini via REST from the backend, structured JSON output with response schemas, model fallback list, result validation against input. Resume assistant already has a `match-jobs` action (1–30 jobs). | `backend/src/modules/resume/resume-assistant-api.js` |
| Plans | Firestore-backed monthly quotas for interviews/assessments/research; transactional charge/refund helpers. | `billing-api.js`, `shared/plan-pricing.js` |
| **Existing job search** | `GET /api/jobs/india` → Adzuna India API (server-side key), normalised listings, 10-min in-memory cache, per-user rate limit. UI: **Jobs → Search** tab with role/city/fresher filters, "your skills it mentions", and one-click "Tailor my resume". | `backend/src/modules/jobs/jobs-api.js`, `frontend/src/features/resume/components/JobSearch.jsx`, `services/job-feeds.js`, `services/job-filters.js` |
| Tests | Node built-in test runner over backend, shared and frontend service modules. No lint/type-check. | root `package.json` `test` script |

Known constraints that shape the design:

- In-memory caches and rate limits are per Lambda instance (documented gap). A shared job index needs Firestore, not memory.
- Resume text, not structured data, is what the server holds today. A structured job profile is new data.
- `App.jsx` is large; new UI should live in its own feature folder and be lazy-loaded like the others.

## 2. Reuse map

| Need | Reuse | New |
| --- | --- | --- |
| Auth on every job endpoint | `authenticateRequest` | — |
| Resume text | `users/{uid}/resumes/current` + `useResumeStore` | — |
| Skills, years, degree, certs, contact | `analyzeAts().resume` | — |
| JD skill/experience parsing | `parseJobDescription`, `cleanJobTitle` | — |
| Related-skill partial credit | taxonomy `group` field | — |
| City aliases | `CITY_ALIASES` in `job-filters.js` | move to `shared/jobs/locations.js`, extend with states, NCR, remote scopes |
| Adzuna fetch + normalise | `jobs-api.js` | wrap as the first connector; keep `/api/jobs/india` working unchanged |
| Gemini call loop, schema, validation | `resume-assistant-api.js` pattern | extract a small `gemini-client.js` so job code doesn't copy the loop |
| Tailor-to-job hand-off | `/resume/match-tailor` with `state.tailorJob` | — |
| Designations, companies, employment history, industries | — | Gemini structured extraction, grounded against the resume text |

## 3. Job sources — what can be integrated compliantly

The brief rules out scraping, bypassing access controls and collecting job-board passwords. Under those rules, most of the named consumer job boards **cannot be integrated today** because they offer no public job-search API to third-party candidate tools. Verify each provider's current terms before enabling it; these change.

| Source | Status | Notes |
| --- | --- | --- |
| LinkedIn | Unavailable | Job APIs are restricted to approved ATS/Talent Solutions partners. |
| Naukri | Unavailable | No public candidate-side API; employer products only. |
| Apna | Unavailable | No public API. |
| Indeed | Unavailable | Publisher job-search API closed to new publishers. |
| Wellfound | Unavailable | No public API. |
| Foundit | Unavailable | No public API. |
| Internshala | Unavailable | No public API. |
| **Adzuna** | **Live** | Already integrated; aggregates many Indian listings. |
| **Company career pages** | **Buildable, no key** | Public, documented job-board APIs from ATS vendors: Greenhouse (`boards-api.greenhouse.io`), Lever (`api.lever.co/v0/postings`), Ashby (`api.ashbyhq.com/posting-api`), SmartRecruiters, Workable. Needs a curated list of companies. |
| Jooble | Buildable, free key | REST API with India coverage; attribution required. |
| Remotive / Arbeitnow | Buildable, no key | Public remote-job feeds; attribution required. |
| Careerjet | Buildable, partner ID | Affiliate API; confirm terms. |

"Unavailable" sources still appear in the Sources dashboard with that status and a pointer to the compliant alternatives, as the brief requires. When a partnership is approved later, a connector can be added without touching the rest of the system.

Because no source has per-user OAuth, **"connect / disconnect" means enabling or disabling a server-level source for that user's discovery**, not linking a personal job-board account.

## 4. Design as built

### 4.1 Shared, pure modules (`shared/jobs/`, tests in `jobs-shared.test.js`)

- `locations.js` normalises free-text locations to `{ cities, states, countries, remote }`. It has an alias table (Bangalore→Bengaluru, Gurgaon→Gurugram; Delhi NCR = Delhi, Gurugram, Noida, Ghaziabad, Faridabad) and recognises every Indian state and union territory. Work mode is read from the title, the location, or an explicit statement in the description ("Work mode: Hybrid", "This role is fully remote"). A bare mention such as "remote-first culture" is ignored, and an unstated mode stays `null`. A location outside the preferred places is a mismatch, including foreign cities; only under "Anywhere in India" does an unrecognised place stay "not stated", because it could be a small Indian town. India-only sources (Adzuna) set `country: "India"` on their listings. Region names such as APAC count only when deciding whether a remote role is open to India. Preference ids look like `city:Noida`, `region:delhi-ncr`, `state:Karnataka`, `country:India`, `remote:india` and `remote:worldwide`.
- `titles.js` handles title normalisation (abbreviations, seniority and posting qualifiers), 29 role families with adjacency (e.g. Data Analyst ↔ BI / Reporting / MIS Analyst, Power BI Developer), `titleSimilarity`, `relatedTitles` and `seniorityLevel`. It works offline; AI suggestions are added on top.
- `match-engine.js`: `scoreJob(profile, job)` returns a 0–100 score with per-criterion results, matched, related and missing skills, reasons, concerns, a confidence level and a summary. Skills and education are read from the listing by the existing ATS parser (`parseJobDescription`), including required/preferred tiers and the taxonomy's related-skill groups. A criterion with no evidence on either side is **"not stated"** and counts as neutral (0.5); it is never credited or penalised as if known. Employment type and salary are not weighted: a mismatch is reported as a concern, and the filters can exclude it.
- `match-weights.js` holds the defaults (title 25, skills 25, experience 20, location 15, education 10, industry 5). `JOB_MATCH_WEIGHTS` overrides them on the backend, rescaled to total 100; an invalid value falls back to the defaults.

### 4.2 Backend (`backend/src/modules/jobs/`, tests in `discovery-api.test.js`)

| File | Role |
| --- | --- |
| `connectors/http.js` | Connector interface; `fetchJson` with timeouts and mapping of 429 / 401 / 403 / 404 / network errors; TTL cache with in-flight de-duplication, rate-limit back-off and stale-on-error fallback; bounded concurrency. |
| `connectors/adzuna.js` | Wraps the existing `searchIndiaJobs`, using up to 3 titles × 2 locations. `/api/jobs/india` is unchanged apart from an optional `refresh` flag. |
| `connectors/career-pages.js` | Greenhouse, Lever and Ashby public job-board APIs for the employers listed in `JOB_CAREER_BOARDS`, or the built-in `DEFAULT_CAREER_BOARDS` (21 employers hiring in India) when it is empty, so discovery works without any API key. From the built-in boards only India listings, and remote ones open to India, are kept. Boards return every opening, so a listing is kept only when its title is ≥ 0.8 similar (same role family or containing the title) to any of the candidate's confirmed titles (`matchTitles`: targets, current and related). Adjacent families are excluded here because the candidate's related titles already name the adjacent roles they want. Timeout 18 s per board, 8 boards in parallel, cached for 30 minutes. Boards still loading after about 17 s are left out of that search and cached for the next one. |
| `connectors/jooble.js` | Jooble REST API, enabled when `JOOBLE_API_KEY` is set. Cached for 30 minutes. |
| `connectors/remotive.js` | Remotive public remote-jobs API, used only when the candidate accepts remote work. Its search matches words anywhere in a posting, so results are filtered to titles ≥ 0.5 similar to the candidate's. Cached for 6 hours. |
| `connectors/catalog.js` | Live connectors, plus LinkedIn, Naukri, Indeed, Foundit, Apna, Wellfound and Internshala listed as unavailable, each with a reason and alternatives. |
| `listing.js` | The common listing shape (`makeListing`), HTML-to-text conversion that keeps line breaks for the JD parser, and URL validation. Fields a source doesn't provide stay empty. |
| `aggregator.js` | Runs the enabled and configured connectors in parallel, records per-source status (in memory and in `jobSourceStatus/{id}`), and de-duplicates by canonical URL or by company + title + city. Seniority is kept, so a senior and a junior opening stay separate. Each source has a 20 s budget: a slower source is reported as "still loading" while its fetch finishes in the background and fills the cache for the next search, keeping discovery inside the 29 s Lambda timeout. |
| `job-profile.js` | `sanitizeProfile` for the confirmed profile; `deterministicFacts` from `analyzeAts`; the Gemini extraction schema and prompt; `groundExtraction`, which drops any name, title, company, institution, certification or skill not present in the resume text; `buildDraftProfile`. |
| `discovery-api.js` | The HTTP handlers listed below, with Firebase auth on every route and per-user rate limits. |
| `../../gemini-client.js` | Structured-JSON Gemini call with model fallback. The resume assistant still has its own copy of this loop; migrating it is a follow-up. |

### 4.3 API

| Method and path | Purpose |
| --- | --- |
| `GET /api/jobs/profile` | Confirmed profile, latest extracted draft, per-user source preferences. |
| `PUT /api/jobs/profile` `{ profile }` | Save the profile the candidate confirmed. |
| `POST /api/jobs/profile` `{ action: "extract", resumeText?, force? }` | Draft profile from the browser's resume text, or from the account copy when the body has none. Cached per resume hash. Falls back to rule-based facts if AI is unavailable. Rate-limited to 5 per minute. |
| `POST /api/jobs/profile` `{ action: "related-titles", title }` | Equivalent titles; AI results cached in `titleExpansions`, with offline role families as the fallback. |
| `POST /api/jobs/discover` `{ refresh? }` | Searches the confirmed profile's top 3 titles across the enabled sources, then scores and ranks the results (up to 150). Cached for 10 minutes per profile; `refresh` bypasses source caches and is limited to 3 per 5 minutes. Returns `409 PROFILE_REQUIRED` when there is no confirmed profile. |
| `GET /api/jobs/sources` | Every source with its status (`live` / `error` / `not-configured` / `unavailable`), last successful sync, last error, and the user's enabled flag. |
| `PUT /api/jobs/sources` `{ sourceId, enabled }` | Include or exclude a live source in this user's discovery. |
| `GET /api/jobs/saved` | Saved and tracked jobs, newest first (up to 300). |
| `PUT /api/jobs/saved` `{ job, status, note?, match?, applicationMethod? }` | Save a job or update its status (`saved`, `applied`, `interviewing`, `offer`, `rejected`, `withdrawn`). The job snapshot is re-validated server-side, status history is kept, and `appliedAt` is set the first time the job leaves `saved`. |
| `DELETE /api/jobs/saved?id=` | Remove a tracked job. |

### 4.4 Firestore (additive; client rules deny all)

| Path | Contents |
| --- | --- |
| `users/{uid}/jobProfile/current` | `confirmed` and `confirmedAt`; `extracted` (with `resumeHash`, `aiStatus` and `extractedAt`); `sourcePrefs` (`{ sourceId: false }` disables a source). A new extraction never overwrites `confirmed`. |
| `users/{uid}/savedJobs/{sha256(jobId)}` | Job snapshot, status, history, note, match summary, application method, timestamps. |
| `jobSourceStatus/{sourceId}` | Last attempt, success, count and error, shared across Lambda instances. |
| `titleExpansions/{sha256(title)}` | Cached related titles (no personal data). |

### 4.5 Frontend (`frontend/src/features/jobs/`, lazy-loaded)

Routes are `/jobs` (Discovery), `/jobs/saved`, `/jobs/applied`, `/jobs/profile` (confirmation and preferences) and `/jobs/sources` (Connected Platforms). They are tabs of the "Jobs" section in the workspace navigation, shown only to signed-in Google or Microsoft accounts. Job details open in a native `<dialog>` instead of a `/jobs/:id` route, because listings come from live searches rather than an index that could be looked up by id. The live search at `/resume/job-match` is the **Jobs → Search** tab and is open to every account. Pure helpers live in `services/job-view.js` (tests in `job-view.test.js`).

- **Profile:** "Read my resume" sends the browser's resume text, or uses the account copy. Every extracted field is editable. Target and related designations have one-click suggestions plus "Suggest similar titles", and the form also covers skills (primary, secondary, tools), experience, education, certifications, industries and preferences (multiple locations, work modes, employment types, salary in LPA, industries). When a newer extraction exists, a banner offers to load it into the form; nothing is saved until **Confirm profile**.
- **Discovery:** filters for designation or company, location, work mode, employment type, experience fit, stated salary, match score, date posted, company, industry and source. Sorting by match, recency, salary (high or low) or relevance. Cards show the logo only when the source provides one (initials otherwise), salary only when stated, matched and missing skills, and source and date. A "Where these listings came from" panel shows each source's result.
- **Apply:** Apply opens the listing (or the ATS apply URL) in a new tab and then asks "Did you apply?". Only a yes marks the job as applied, with method `external`.

### 4.6 Configuration

| Variable | Where | Notes |
| --- | --- | --- |
| `JOB_CAREER_BOARDS` | `template.yaml` parameter `JobCareerBoards` / `backend/.env` | JSON array of `{ ats, board, company }`; ats is `greenhouse`, `lever` or `ashby`; up to 40 boards. Empty uses the built-in employer list; `[]` turns career pages off. |
| `JOB_MATCH_WEIGHTS` | parameter `JobMatchWeights` / `backend/.env` | Optional JSON weights. |
| `JOOBLE_API_KEY`, `JOOBLE_API_HOST` | `backend/.env` | **Not referenced in `template.yaml` yet**: resolving a key that is missing from the Secrets Manager secret fails the deploy. Add the key to the `albero-innovation/backend` secret first, then add `JOOBLE_API_KEY: !Sub "{{resolve:…:JOOBLE_API_KEY}}"` to `template.yaml`. |

### 4.7 Live verification

The career-page connectors (Greenhouse: Groww; Lever: Meesho, CRED; Ashby: Notion) and Remotive were run against the live APIs with a sample Data Analyst / Software Engineer profile. Normalised output had no leftover HTML, entities or mojibake, and every listing had a date, location and description. Scoring about 50 listings took about 0.3–0.4 s. Four problems found in these runs were fixed and are covered by regression tests: loose career-page title filtering (a Tax Accountant matched Data Analyst), foreign cities scoring as "unknown" location, work mode inferred from incidental "remote" mentions, and Remotive's broad keyword search. Adzuna and Jooble were not run live (no keys in this environment), and the Firebase-backed endpoints were not exercised end to end. On 2026-12-17 the built-in employer list was run live with no keys configured: 38 openings for a Software Engineer profile, 7 for Data Analyst, 41 for sales, 20 for HR and 5 for Accountant, all in India; the first search took about 9 s and later ones under 1 s.

## 5. Not done yet / follow-ups

1. **Phase 7 and later of the brief**: the brief was cut off at "2. External". Direct application through an authorised integration is impossible with the current sources; external apply plus tracking is built. Email application and anything else in the missing text still need the full brief.
2. **Persistent job index**: listings are cached in memory per Lambda instance (as `/api/jobs/india` already does). A Firestore `jobPostings` index with TTL would share caches across instances and allow `/jobs/:id` deep links.
3. **Pincode / radius search**: none of the current sources supports it for India, so it isn't offered.
4. **Plan quotas**: extraction and title expansion are rate-limited but not counted against the monthly plan quota. Decide whether Job Discovery is a paid feature.
5. **Provider terms**: confirm Adzuna, Jooble and Remotive attribution and call limits, and that each employer in `JOB_CAREER_BOARDS` (and in the built-in list) is acceptable to list. Recheck the built-in list periodically, because employers change job-board providers.
6. Move `resume-assistant-api.js` onto `gemini-client.js`.
7. The shared ATS skill parser sometimes reads skills from employer boilerplate (e.g. "Recruitment" from an equal-opportunity paragraph), and these then appear under missing skills. Fixing it means changing `shared/ats/ats-engine.js`, which the ATS checker also uses (and which is copied into the Albero Academy site), so it is left for a separate change.
8. A sign-in-and-click-through test in a browser against the deployed API.
