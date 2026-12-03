/**
 * The operator's AI provider, from `VITE_AI_PROVIDER` in `.env`. Vite exposes
 * `VITE_` variables to the page; the value names a provider and holds no key.
 *
 * `gemini` makes Gemini the default AI Provider for voice and typed chat (a
 * choice saved in the browser still wins) and sends the HUD summary to the
 * Gemini route. Any other value, or none, keeps the upstream defaults.
 */
export function configuredAiProvider(env = import.meta.env) {
  return env?.VITE_AI_PROVIDER === 'gemini' ? 'gemini' : null;
}

/** Request-service endpoints that follow the configured provider. */
export function aiProviderEndpoints(provider = configuredAiProvider()) {
  return provider === 'gemini' ? { summary: '/api/gemini/hud-summary' } : {};
}
