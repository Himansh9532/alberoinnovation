import assert from "node:assert/strict";
import test from "node:test";
import { getLambdaSourceIp, resolveClientAddress } from "./middleware/client-address.js";

test("lambda source IP supports API Gateway HTTP API (v2) and REST API (v1) events", () => {
  assert.equal(getLambdaSourceIp({ requestContext: { http: { sourceIp: "203.0.113.5" } } }), "203.0.113.5");
  assert.equal(getLambdaSourceIp({ requestContext: { identity: { sourceIp: "198.51.100.7" } } }), "198.51.100.7");
  assert.equal(getLambdaSourceIp({}), undefined);
});

test("forwarded headers are ignored unless TRUST_PROXY is enabled", () => {
  const headers = { "x-forwarded-for": "1.1.1.1, 10.0.0.2" };
  assert.equal(resolveClientAddress(headers, "10.0.0.9", false), "10.0.0.9");
});

test("behind a trusted proxy the proxy-appended (right-most) address is used, not the spoofable first hop", () => {
  assert.equal(resolveClientAddress({ "x-forwarded-for": "6.6.6.6, 203.0.113.5" }, "10.0.0.9", true), "203.0.113.5");
  assert.equal(resolveClientAddress({ "x-forwarded-for": ["6.6.6.6", "203.0.113.8"] }, "10.0.0.9", true), "203.0.113.8");
  assert.equal(resolveClientAddress({}, "10.0.0.9", true), "10.0.0.9");
});
