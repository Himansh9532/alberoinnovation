/**
 * Structured-JSON Gemini call with model fallback, used by AI Job Discovery.
 * Mirrors the request pattern in modules/resume/resume-assistant-api.js
 * (which keeps its own copy for now; migrate it here in a separate change).
 */
const DEFAULT_MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash"];

export function geminiModels(env = process.env) {
  return [...new Set([env.GEMINI_MODEL, ...DEFAULT_MODELS].map((model) => String(model || "").trim()).filter((model) => /^[A-Za-z0-9._-]+$/.test(model)))];
}

export function isGeminiConfigured(env = process.env) {
  return Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY !== "undefined");
}

function httpError(statusCode, message, code) {
  return Object.assign(new Error(message), { statusCode, code });
}

/**
 * @param {{ system: string, prompt: string, schema: object, timeoutMs?: number, temperature?: number, maxOutputTokens?: number, fetchImpl?: typeof fetch, env?: object, label?: string }} options
 * @returns {Promise<object>} the parsed JSON object
 */
export async function callGeminiJson({ system, prompt, schema, timeoutMs = 45000, temperature = 0.2, maxOutputTokens, fetchImpl = fetch, env = process.env, label = "job discovery" }) {
  if (!isGeminiConfigured(env)) throw httpError(503, "AI is not configured on the server.", "AI_NOT_CONFIGURED");
  let lastStatus = 0;
  let lastMessage = "";
  for (const model of geminiModels(env)) {
    let upstream;
    try {
      upstream = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature, ...(maxOutputTokens ? { maxOutputTokens } : {}), responseMimeType: "application/json", responseSchema: schema },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      lastStatus = 0;
      lastMessage = error?.name || "network error";
      continue;
    }
    if (!upstream.ok) {
      lastStatus = upstream.status;
      lastMessage = await upstream.json().then((body) => body?.error?.message || "", () => "");
      if ([429, 500, 503].includes(upstream.status)) continue;
      break;
    }
    let text;
    try {
      const payload = await upstream.json();
      text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("");
      return JSON.parse(text || "");
    } catch {
      throw httpError(502, "The AI returned an unexpected response. Please try again.", "AI_RESPONSE_INVALID");
    }
  }
  console.error(`Gemini ${label} request failed with HTTP ${lastStatus || "network"}: ${String(lastMessage).slice(0, 200)}`);
  if (lastStatus === 401 || lastStatus === 403) throw httpError(502, "The AI provider rejected the server's credentials.", "AI_PROVIDER_AUTH_FAILED");
  throw httpError(503, "AI is temporarily unavailable. Please try again shortly.", "AI_TEMPORARILY_UNAVAILABLE");
}
