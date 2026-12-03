import assert from "node:assert/strict";
import test from "node:test";
import { describeAssistantError, getAiAccess, readJsonSafely } from "./research-ai.js";

const firebaseUser = { authProvider: "firebase" };

test("demo and free accounts are gated before using AI paper help", () => {
  assert.deepEqual(getAiAccess({ authProvider: "local" }, null, "loaded"), { state: "locked", reason: "account" });
  assert.deepEqual(getAiAccess(firebaseUser, { plan: "free", usage: { research: { used: 0, limit: 0 } } }, "loaded"), { state: "locked", reason: "plan" });
  assert.deepEqual(getAiAccess(firebaseUser, { plan: "plus", usage: { research: { used: 10, limit: 10 } } }, "loaded"), { state: "locked", reason: "quota", limit: 10 });
  assert.equal(getAiAccess(firebaseUser, { plan: "pro", usage: { research: { used: 4, limit: 30 } } }, "loaded").remaining, 26);
  assert.equal(getAiAccess(firebaseUser, null, "error").state, "available");
});

test("assistant errors are mapped to friendly messages", () => {
  assert.equal(describeAssistantError({ thrown: new Error("Social sign-in is not configured yet. Add the Firebase web app settings to .env.local.") }).action, "signin");
  assert.doesNotMatch(describeAssistantError({ thrown: new Error("Add settings to .env.local") }).message, /\.env/);
  assert.equal(describeAssistantError({ status: 402, code: "QUOTA_EXHAUSTED" }).action, "upgrade");
  assert.equal(describeAssistantError({ status: 401, code: "AUTH_INVALID" }).action, "signin");
  assert.doesNotMatch(describeAssistantError({ status: 503, message: "Add the AI provider API key to the server environment." }).message, /environment/);
});

test("non-JSON responses are read safely", async () => {
  const html = { headers: new Headers({ "content-type": "text/html" }), json: async () => { throw new Error("bad"); } };
  assert.deepEqual(await readJsonSafely(html), {});
  const broken = { headers: new Headers({ "content-type": "application/json" }), json: async () => { throw new Error("bad"); } };
  assert.deepEqual(await readJsonSafely(broken), {});
});
