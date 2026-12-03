/**
 * Reads a fetch Response body as JSON without throwing.
 * Returns null when the server is down, returns HTML (e.g. a dev-server 404/502 page) or an empty body,
 * so callers can show a friendly message instead of "Unexpected end of JSON input".
 */
export async function readJsonResponse(response) {
  const contentType = response?.headers?.get?.("content-type") || "";
  if (!/\bjson\b/i.test(contentType)) return null;
  try {
    const data = await response.json();
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}
