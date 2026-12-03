import { createGeminiChatHandler } from './gemini/chat.js';
import { createGeminiHudSummaryHandler } from './gemini/hud-summary.js';
import { createGeminiTokenHandler } from './gemini/realtime.js';
import { sameSiteGated } from './common/same-site.js';

/** Mint constrained Live API credentials; the permanent key stays on Node. */
function geminiLiveProxy({ annotationGuidance, realtime = {} } = {}) {
  function install(middlewares) {
    middlewares.use(
      '/api/gemini/chat',
      createGeminiChatHandler({ ...realtime, annotationGuidance }),
    );
    middlewares.use(
      '/api/gemini/token',
      createGeminiTokenHandler({ ...realtime, annotationGuidance }),
    );
    // The HUD summary on Gemini, gated as the OpenAI one is.
    middlewares.use(
      '/api/gemini/hud-summary',
      sameSiteGated(createGeminiHudSummaryHandler()),
    );
  }
  return {
    name: 'gemini-live-proxy',
    configureServer(server) {
      install(server.middlewares);
    },
    configurePreviewServer(server) {
      install(server.middlewares);
    },
  };
}

export { geminiLiveProxy };
