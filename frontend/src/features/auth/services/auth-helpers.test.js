import assert from "node:assert/strict";
import test from "node:test";
import { friendlyAuthError } from "./auth-errors.js";
import { readJsonResponse } from "./http-response.js";
import { getPasswordStrength } from "./password-strength.js";

test("readJsonResponse returns parsed JSON for JSON responses", async () => {
  const response = new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
  assert.deepEqual(await readJsonResponse(response), { ok: true });
});

test("readJsonResponse returns null for empty, HTML, or malformed bodies instead of throwing", async () => {
  assert.equal(await readJsonResponse(new Response("", { status: 502 })), null);
  assert.equal(await readJsonResponse(new Response("<html>Bad gateway</html>", { headers: { "Content-Type": "text/html" } })), null);
  assert.equal(await readJsonResponse(new Response("{", { headers: { "Content-Type": "application/json" } })), null);
  assert.equal(await readJsonResponse(undefined), null);
});

test("friendlyAuthError hides raw Firebase text", () => {
  assert.equal(
    friendlyAuthError({ code: "auth/invalid-credential", message: "Firebase: Error (auth/invalid-credential)." }),
    "Email or password is incorrect. Check your details and try again.",
  );
  assert.equal(friendlyAuthError({ code: "auth/some-new-code", message: "Firebase: Error (auth/some-new-code)." }, "Fallback."), "Fallback.");
  assert.equal(friendlyAuthError(new Error("Failed to execute 'json' on 'Response': Unexpected end of JSON input"), "Fallback."), "Fallback.");
  assert.equal(friendlyAuthError(new TypeError("Failed to fetch"), "Fallback."), "Fallback.");
  assert.equal(friendlyAuthError(new Error("Add the Firebase web app settings to .env.local."), "Fallback."), "Fallback.");
});

test("friendlyAuthError keeps our own friendly messages", () => {
  assert.equal(friendlyAuthError(new Error("Enter your full name.")), "Enter your full name.");
  assert.equal(friendlyAuthError(null, "Fallback."), "Fallback.");
});

test("getPasswordStrength grades length and character variety", () => {
  assert.equal(getPasswordStrength("").score, 0);
  assert.equal(getPasswordStrength("abc").score, 1);
  assert.match(getPasswordStrength("abc").hint, /5 more characters/);
  assert.equal(getPasswordStrength("abcdefgh").score, 2);
  assert.equal(getPasswordStrength("aaaaaaaaaaaa").score, 2);
  assert.equal(getPasswordStrength("Placement24").score, 3);
  assert.equal(getPasswordStrength("Placement@2026").score, 4);
});
