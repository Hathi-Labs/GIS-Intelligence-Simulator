import test from 'node:test';
import assert from 'node:assert/strict';
import { aiProviderEndpoints, configuredAiProvider } from './aiProvider.js';

test('only VITE_AI_PROVIDER=gemini selects Gemini', () => {
  assert.equal(configuredAiProvider({ VITE_AI_PROVIDER: 'gemini' }), 'gemini');
  for (const env of [
    {},
    undefined,
    { VITE_AI_PROVIDER: '' },
    { VITE_AI_PROVIDER: 'openai' },
    { VITE_AI_PROVIDER: 'Gemini ' },
  ])
    assert.equal(configuredAiProvider(env), null);
});

test('Gemini moves the HUD summary; no setting changes no endpoint', () => {
  assert.deepEqual(aiProviderEndpoints('gemini'), {
    summary: '/api/gemini/hud-summary',
  });
  assert.deepEqual(aiProviderEndpoints(null), {});
  // Outside Vite there is no import.meta.env, so nothing changes.
  assert.deepEqual(aiProviderEndpoints(), {});
});
