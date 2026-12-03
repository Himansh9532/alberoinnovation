/**
 * Client address used as the key for in-memory rate limits (admin login, contact form, AI endpoints).
 *
 * - Lambda: API Gateway sets the caller's IP itself (HTTP API v2 `requestContext.http.sourceIp`,
 *   REST API v1 `requestContext.identity.sourceIp`), so it cannot be spoofed by request headers.
 * - Node server: uses the socket address. Only when TRUST_PROXY=true (the server sits behind exactly one
 *   reverse proxy that appends to X-Forwarded-For) the right-most X-Forwarded-For entry is used — the entry
 *   written by our proxy. The left-most ("first hop") entry is client-controlled and would let an attacker
 *   rotate fake IPs to bypass lockouts, so it is never trusted.
 *
 * Limitation: the rate-limit maps are per process. On Lambda each warm instance has its own map, so limits
 * are best-effort, not global; use API Gateway throttling / WAF for hard limits.
 */
export function getLambdaSourceIp(event) {
  return event?.requestContext?.http?.sourceIp || event?.requestContext?.identity?.sourceIp || undefined;
}

export function resolveClientAddress(headers, socketAddress, trustProxy = process.env.TRUST_PROXY === "true") {
  if (trustProxy) {
    const raw = headers?.["x-forwarded-for"];
    const forwarded = (Array.isArray(raw) ? raw.join(",") : String(raw || ""))
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
    if (forwarded.length) return forwarded[forwarded.length - 1];
  }
  return socketAddress || undefined;
}
