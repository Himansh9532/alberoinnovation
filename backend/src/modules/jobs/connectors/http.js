/**
 * HTTP + caching helpers shared by job-source connectors.
 *
 * Connector interface (every file in this folder exports one object):
 *   id, label, kind, homepage, description, attribution
 *   isConfigured(env) → boolean
 *   search({ titles, locations }, { env, fetchImpl, refresh }) → Promise<{ jobs, requests }>
 * search() throws a ConnectorError; the aggregator records it as the source's status.
 */
import { setBoundedMapEntry } from "../../../middleware/bounded-map.js";

export class ConnectorError extends Error {
  constructor(message, code = "UPSTREAM_FAILED", retryAfterMs = 0) {
    super(message);
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

/** GET/POST JSON with a timeout; maps failures to ConnectorError codes (TIMEOUT, RATE_LIMITED, AUTH_FAILED, NOT_FOUND, UPSTREAM_FAILED). */
export async function fetchJson(url, { fetchImpl = fetch, method = "GET", body, headers = {}, timeoutMs = 12000 } = {}) {
  let response;
  try {
    response = await fetchImpl(url, {
      method,
      headers: { Accept: "application/json", "User-Agent": "AlberoJobDiscovery/1.0", ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    throw new ConnectorError(timedOut ? "The source took too long to respond." : "The source could not be reached.", timedOut ? "TIMEOUT" : "UPSTREAM_FAILED");
  }
  if (response.status === 429) {
    const retryAfter = Number(response.headers?.get?.("retry-after")) || 60;
    throw new ConnectorError("The source is rate-limiting requests.", "RATE_LIMITED", retryAfter * 1000);
  }
  if (response.status === 401 || response.status === 403) throw new ConnectorError("The source rejected the server's credentials.", "AUTH_FAILED");
  if (response.status === 404) throw new ConnectorError("The source returned 404 (check the board or endpoint name).", "NOT_FOUND");
  if (!response.ok) throw new ConnectorError(`The source returned HTTP ${response.status}.`, "UPSTREAM_FAILED");
  try {
    return await response.json();
  } catch {
    throw new ConnectorError("The source returned an unreadable response.", "UPSTREAM_FAILED");
  }
}

/** Small TTL cache with in-flight de-duplication and rate-limit back-off, per connector. */
export function createCache({ ttlMs, maxEntries = 200 }) {
  const entries = new Map();
  const inflight = new Map();
  let blockedUntil = 0;
  return {
    async get(key, load, { refresh = false } = {}) {
      const hit = entries.get(key);
      if (!refresh && hit && Date.now() - hit.at < ttlMs) return hit.value;
      if (Date.now() < blockedUntil) {
        if (hit) return hit.value;
        throw new ConnectorError("The source is rate-limiting requests; try again shortly.", "RATE_LIMITED");
      }
      if (inflight.has(key)) return inflight.get(key);
      const promise = (async () => {
        try {
          const value = await load();
          setBoundedMapEntry(entries, key, { at: Date.now(), value }, maxEntries);
          return value;
        } catch (error) {
          if (error?.code === "RATE_LIMITED") blockedUntil = Date.now() + (error.retryAfterMs || 60000);
          if (hit && error?.code !== "AUTH_FAILED") return hit.value;
          throw error;
        } finally {
          inflight.delete(key);
        }
      })();
      inflight.set(key, promise);
      return promise;
    },
    clear() {
      entries.clear();
      blockedUntil = 0;
    },
  };
}

/** Run async tasks with a concurrency limit; returns Promise.allSettled-style results. */
export async function settleAll(tasks, limit = 4) {
  const results = new Array(tasks.length);
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const index = next;
      next += 1;
      try {
        results[index] = { status: "fulfilled", value: await tasks[index]() };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

/** Throw the first error when every task failed; otherwise return the fulfilled values. */
export function fulfilledOrThrow(results) {
  const values = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  if (!values.length && results.length) {
    const reason = results.find((result) => result.status === "rejected").reason;
    throw reason instanceof ConnectorError ? reason : new ConnectorError(reason?.message || "The source failed.");
  }
  return values;
}
