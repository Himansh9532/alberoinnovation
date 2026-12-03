import assert from "node:assert/strict";
import test from "node:test";
import { createResearchAssistantHandler, validateResearchAssistantPayload } from "./research-assistant-api.js";

const abstract = "This study examines how machine learning models predict crop yield from weather and soil data in India.";
const validPayload = { action: "summarize", paperId: "https://openalex.org/W1", title: "Q", abstract };

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = body; },
    get json() { return JSON.parse(this.body); },
  };
}

function createRequest(body = validPayload, address = "203.0.113.5") {
  return { method: "POST", headers: {}, socket: { remoteAddress: address }, body: JSON.stringify(body) };
}

function geminiOk(text = "Research focus: crop yield prediction.") {
  return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
}

function createHarness(overrides = {}) {
  const calls = { consume: 0, refund: [], fetch: 0, auth: 0 };
  const handler = createResearchAssistantHandler({
    authenticate: async (request) => {
      calls.auth += 1;
      return { uid: request.headers.uid || "student-1" };
    },
    consumeUsage: async () => {
      calls.consume += 1;
      return { month: "2026-12", usage: { research: { used: 1, limit: 10 } } };
    },
    refundUsage: async (uid, month) => { calls.refund.push({ uid, month }); },
    fetch: async () => { calls.fetch += 1; return geminiOk(); },
    getApiKey: () => "test-key",
    ...overrides,
  });
  return { handler, calls };
}

test("paper titles of any non-empty length are accepted", () => {
  assert.equal(validateResearchAssistantPayload(validPayload), "");
  assert.match(validateResearchAssistantPayload({ ...validPayload, title: "  " }), /title is invalid/);
  assert.match(validateResearchAssistantPayload({ ...validPayload, abstract: "short" }), /enough abstract text/);
});

test("a successful answer charges usage once and is not refunded", async () => {
  const { handler, calls } = createHarness();
  const response = createResponse();
  await handler(createRequest(), response);
  assert.equal(response.statusCode, 200);
  assert.match(response.json.answer, /crop yield/);
  assert.equal(calls.consume, 1);
  assert.deepEqual(calls.refund, []);
});

test("usage is refunded when every AI model fails", async () => {
  const { handler, calls } = createHarness({
    fetch: async () => ({ ok: false, status: 503, json: async () => ({ error: { message: "overloaded" } }) }),
  });
  const response = createResponse();
  await handler(createRequest(), response);
  assert.equal(response.statusCode, 503);
  assert.equal(response.json.code, "AI_UNAVAILABLE");
  assert.deepEqual(calls.refund, [{ uid: "student-1", month: "2026-12" }]);
});

test("usage is refunded when the AI returns an empty answer", async () => {
  const { handler, calls } = createHarness({ fetch: async () => geminiOk("   ") });
  const response = createResponse();
  await handler(createRequest(), response);
  assert.equal(response.statusCode, 503);
  assert.equal(calls.refund.length, 1);
});

test("an exhausted quota is reported without calling the AI", async () => {
  const { handler, calls } = createHarness({
    consumeUsage: async () => { throw Object.assign(new Error("You have used all 0 research this month."), { statusCode: 402, code: "QUOTA_EXHAUSTED" }); },
  });
  const response = createResponse();
  await handler(createRequest(), response);
  assert.equal(response.statusCode, 402);
  assert.equal(response.json.code, "QUOTA_EXHAUSTED");
  assert.equal(calls.fetch, 0);
  assert.equal(calls.refund.length, 0);
});

test("configuration errors never leak developer text", async () => {
  const missingKey = createHarness({ getApiKey: () => "" });
  const keyResponse = createResponse();
  await missingKey.handler(createRequest(), keyResponse);
  assert.equal(keyResponse.statusCode, 503);
  assert.doesNotMatch(keyResponse.body, /API key|environment/i);
  assert.equal(missingKey.calls.consume, 0);

  const billingDown = createHarness({
    consumeUsage: async () => { throw Object.assign(new Error("Add Firebase Admin credentials to the server environment."), { statusCode: 503, code: "BILLING_NOT_CONFIGURED" }); },
  });
  const billingResponse = createResponse();
  await billingDown.handler(createRequest(), billingResponse);
  assert.equal(billingResponse.statusCode, 503);
  assert.doesNotMatch(billingResponse.body, /Firebase|environment/i);
});

test("rate limiting is keyed on the signed-in user, not the shared IP", async () => {
  const { handler } = createHarness();
  for (let index = 0; index < 8; index += 1) {
    const response = createResponse();
    await handler(createRequest(), response);
    assert.equal(response.statusCode, 200);
  }
  const limited = createResponse();
  await handler(createRequest(), limited);
  assert.equal(limited.statusCode, 429);

  const otherStudent = createResponse();
  const request = createRequest();
  request.headers.uid = "student-2";
  await handler(request, otherStudent);
  assert.equal(otherStudent.statusCode, 200);
});

test("repeated unauthenticated requests from one IP are throttled before auth", async () => {
  const { handler, calls } = createHarness({
    authenticate: async () => {
      calls.auth += 1;
      throw Object.assign(new Error("Sign in with your Albero Recruitment AI account."), { statusCode: 401, code: "AUTH_REQUIRED" });
    },
  });
  for (let index = 0; index < 20; index += 1) {
    const response = createResponse();
    await handler(createRequest(validPayload, "198.51.100.9"), response);
    assert.equal(response.statusCode, 401);
    assert.equal(response.json.code, "AUTH_REQUIRED");
  }
  const throttled = createResponse();
  await handler(createRequest(validPayload, "198.51.100.9"), throttled);
  assert.equal(throttled.statusCode, 429);
  assert.equal(calls.auth, 20);
});

test("model fallbacks share one total time budget", async () => {
  let attempts = 0;
  const { handler, calls } = createHarness({
    totalBudgetMs: 250,
    perModelTimeoutMs: 150,
    minAttemptMs: 50,
    fetch: (url, { signal }) => {
      attempts += 1;
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(Object.assign(new Error("timeout"), { name: "TimeoutError" })));
      });
    },
  });
  const started = Date.now();
  const response = createResponse();
  await handler(createRequest(), response);
  assert.ok(Date.now() - started < 1000, "fallbacks must stop when the budget is spent");
  assert.ok(attempts < 4, "not every model should be attempted once the budget is spent");
  assert.equal(response.statusCode, 503);
  assert.equal(calls.refund.length, 1);
});
