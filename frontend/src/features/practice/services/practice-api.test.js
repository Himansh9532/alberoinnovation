import assert from "node:assert/strict";
import test from "node:test";
import { describeCredits, postPractice, readJsonResponse, toFriendlyPracticeError } from "./practice-api.js";

function jsonResponse(status, body, contentType = "application/json") {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => contentType },
    json: async () => (typeof body === "string" ? JSON.parse(body) : body),
  };
}

test("readJsonResponse tolerates HTML error pages", async () => {
  assert.equal(await readJsonResponse(jsonResponse(502, "<html>", "text/html")), null);
  assert.equal(await readJsonResponse(jsonResponse(500, "{broken")), null);
  assert.deepEqual(await readJsonResponse(jsonResponse(200, { a: 1 })), { a: 1 });
});

test("errors are mapped to friendly messages", () => {
  assert.equal(toFriendlyPracticeError(new Error("Social sign-in is not configured yet. Add the Firebase web app settings to .env.local.")).code, "AUTH_REQUIRED");
  assert.equal(toFriendlyPracticeError({ code: "QUOTA_EXHAUSTED", error: "You've used all 5 AI mock interviews" }).code, "QUOTA_EXHAUSTED");
  assert.match(toFriendlyPracticeError(new TypeError("Failed to fetch")).message, /internet connection/);
  assert.equal(toFriendlyPracticeError(new Error("Failed to execute 'json' on 'Response'")).message, "Something went wrong. Please try again.");
  assert.equal(toFriendlyPracticeError({ error: "The AI is busy right now." }, 503).message, "The AI is busy right now.");
});

test("postPractice returns a friendly result for success, API errors and timeouts", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => jsonResponse(200, { questions: ["Q"] });
    assert.deepEqual((await postPractice("/api/generate-interview", {}, { token: "t" })).data, { questions: ["Q"] });

    globalThis.fetch = async () => jsonResponse(402, { code: "QUOTA_EXHAUSTED", error: "Upgrade to keep practising." });
    const quota = await postPractice("/api/generate-interview", {}, { token: "t" });
    assert.equal(quota.ok, false);
    assert.equal(quota.code, "QUOTA_EXHAUSTED");

    globalThis.fetch = (url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
    });
    const slow = await postPractice("/api/generate-interview", {}, { token: "t", timeoutMs: 20 });
    assert.equal(slow.code, "TIMEOUT");

    const controller = new AbortController();
    const pending = postPractice("/api/generate-interview", {}, { token: "t", signal: controller.signal });
    controller.abort();
    assert.equal((await pending).code, "CANCELLED");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("credit summaries use plain language", () => {
  assert.equal(
    describeCredits({ plan: "plus", usage: { interviews: { used: 2, limit: 5 } } }, "interviews"),
    "3 of 5 interviews left this month · resets on the 1st of every month.",
  );
  assert.match(describeCredits({ plan: "free", freeUsed: false, usage: { assessments: { used: 0, limit: 1 } } }, "assessments"), /Free plan/);
  assert.equal(describeCredits(null, "interviews"), "");
});
