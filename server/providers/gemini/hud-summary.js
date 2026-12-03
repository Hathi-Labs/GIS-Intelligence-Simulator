import {
  HUD_SUMMARY_RESPONSE_FORMAT,
  hudSummaryInput,
  hudSummaryInstructions,
  keylessHudSummaryResponse,
} from '../../../src/hudSummaryResponse.js';
import { parseHudSummaryReply } from '../openai/hud-summary.js';
import { enforceRateLimit } from '../openai/rate-limit.js';
import { makeCostRateLimiter } from '../common/rate-limit.js';
import { readResponseJsonCapped } from '../common/http.js';
import { readRequestBody } from '../common/request.js';
import { normalizeGeminiModel } from './config.js';

/**
 * A fast model fits a one-line summary the HUD asks for every 15 s. Measured
 * 2026-12-02 with this prompt and schema: about 0.5 s with thinking LOW.
 */
export const GEMINI_HUD_SUMMARY_MODEL_DEFAULT = 'gemini-3.5-flash-lite';

// Bound the upstream request through the last byte of the reply.
const HUD_SUMMARY_TIMEOUT_MS = 10_000;
const HUD_SUMMARY_MAX_RESPONSE_BYTES = 256 * 1024;
const REQUEST_FAILED = 'Gemini HUD summary request failed';

/** The reply text, without thought parts. */
function extractGeminiResponseText(data) {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((part) => !part?.thought)
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('')
    .trim();
}

/**
 * The HUD summary on Gemini, beside the Gemini chat and token routes. It
 * answers as the OpenAI route does: the same `/status` probe, keyless reply,
 * prompt, schema and parser, so the HUD reads either one.
 */
export function createGeminiHudSummaryHandler({
  fetchImpl = (...args) => fetch(...args),
  resolveApiKey = () => process.env.GEMINI_API_KEY,
  resolveModel = () =>
    process.env.GEMINI_HUD_SUMMARY_MODEL || GEMINI_HUD_SUMMARY_MODEL_DEFAULT,
  // Its own per-IP window, set by the same variable as Gemini voice.
  resolveRateLimit = () => process.env.GEV_RATELIMIT_GEMINI_PER_MIN,
  timeoutMs = HUD_SUMMARY_TIMEOUT_MS,
} = {}) {
  // Built on the first paid request, after `.env` has been applied.
  let limiter;
  const send = (res, status, payload) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(payload));
  };
  return async function handleGeminiHudSummary(req, res) {
    // Capability probe: lets the HUD skip its place lookups when there is no
    // summary to feed them to.
    if (req.method === 'GET' && req.url?.split('?')[0] === '/status') {
      send(res, 200, {
        configured: !keylessHudSummaryResponse(resolveApiKey()),
      });
      return;
    }
    if (req.method !== 'POST') {
      send(res, 405, { error: 'Method not allowed' });
      return;
    }
    const apiKey = String(resolveApiKey() ?? '').trim();
    const keyless = keylessHudSummaryResponse(apiKey);
    if (keyless) {
      send(res, keyless.statusCode, keyless.payload);
      return;
    }
    const model = normalizeGeminiModel(resolveModel());
    if (!model || /live|audio|tts/i.test(model)) {
      send(res, 503, {
        error: 'The Gemini HUD summary model configuration is invalid',
      });
      return;
    }
    if (limiter === undefined)
      limiter = makeCostRateLimiter(resolveRateLimit(), 30);
    if (!enforceRateLimit(limiter, req, res)) return;

    try {
      const body = await readRequestBody(req, 64 * 1024);
      const context = JSON.parse(body || '{}');
      const deadline = AbortSignal.timeout(timeoutMs);
      const response = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          redirect: 'error',
          signal: deadline,
          // The key goes in a header, never in the URL.
          headers: {
            'x-goog-api-key': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: hudSummaryInstructions(context?.locale) }],
            },
            contents: [
              { role: 'user', parts: [{ text: hudSummaryInput(context) }] },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              responseJsonSchema: HUD_SUMMARY_RESPONSE_FORMAT.schema,
              maxOutputTokens: 200,
              thinkingConfig: { thinkingLevel: 'LOW' },
            },
          }),
        },
      );
      const data = await readResponseJsonCapped(
        response,
        HUD_SUMMARY_MAX_RESPONSE_BYTES,
        deadline,
      ).catch(() => ({}));
      const { summary, feedState } = parseHudSummaryReply(
        extractGeminiResponseText(data),
        context?.locale,
      );
      if (!response.ok)
        console.warn(`[hud-summary] Gemini upstream HTTP ${response.status}`);
      send(res, response.ok && summary ? 200 : response.status || 502, {
        summary: summary || null,
        feedState,
        // Never relay Gemini's own error text: it can carry project and quota
        // details.
        error: response.ok ? null : REQUEST_FAILED,
      });
    } catch {
      console.warn('[hud-summary] Gemini request failed');
      send(res, 502, { error: REQUEST_FAILED });
    }
  };
}
