import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { EventEmitter } from 'node:events';
import {
  GEMINI_HUD_SUMMARY_MODEL_DEFAULT,
  createGeminiHudSummaryHandler,
} from './hud-summary.js';
import { HUD_SUMMARY_RESPONSE_FORMAT } from '../../../src/hudSummaryResponse.js';

const reply = (parts, init) =>
  Response.json(
    { candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] },
    init,
  );

async function call(
  { method = 'POST', url = '/', body = { locale: 'en' } } = {},
  overrides = {},
) {
  const calls = [];
  const handler = createGeminiHudSummaryHandler({
    resolveApiKey: () => 'fixture-key',
    resolveRateLimit: () => '0',
    fetchImpl: async (target, options) => {
      calls.push({ url: target, options, body: JSON.parse(options.body) });
      return reply([
        { text: 'thinking about Mumbai', thought: true },
        { text: '{"summary":"Mumbai Marine Drive flights","feedState":"nominal"}' },
      ]);
    },
    ...overrides,
  });
  const req = new PassThrough();
  req.method = method;
  req.url = url;
  req.headers = { 'content-type': 'application/json' };
  req.socket = { remoteAddress: '127.0.0.1' };
  const headers = {};
  const res = new EventEmitter();
  res.setHeader = (name, value) => {
    headers[name.toLowerCase()] = value;
  };
  const done = new Promise((resolve) => {
    res.end = (text) => resolve(text);
  });
  req.end(method === 'POST' ? JSON.stringify(body) : undefined);
  await handler(req, res);
  const text = await done;
  return { status: res.statusCode, headers, json: JSON.parse(text), calls };
}

test('the status probe follows the Gemini key', async () => {
  const on = await call({ method: 'GET', url: '/status' });
  assert.deepEqual([on.status, on.json], [200, { configured: true }]);
  const off = await call(
    { method: 'GET', url: '/status' },
    { resolveApiKey: () => '  ' },
  );
  assert.deepEqual([off.status, off.json], [200, { configured: false }]);
  assert.equal(on.calls.length + off.calls.length, 0);
});

test('without a key it answers the keyless reply and calls nobody', async () => {
  const result = await call({}, { resolveApiKey: () => undefined });
  assert.equal(result.status, 200);
  assert.equal(result.json.configured, false);
  assert.equal(result.json.summary, null);
  assert.equal(result.calls.length, 0);
});

test('it sends the HUD prompt and schema with the key in a header', async () => {
  const result = await call({ body: { locale: 'en', placeLabels: ['Mumbai'] } });
  assert.equal(result.status, 200);
  assert.deepEqual(result.json, {
    summary: 'Mumbai Marine Drive flights',
    feedState: 'nominal',
    error: null,
  });
  const [sent] = result.calls;
  assert.equal(
    sent.url,
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_HUD_SUMMARY_MODEL_DEFAULT}:generateContent`,
  );
  assert.ok(!sent.url.includes('fixture-key'));
  assert.equal(sent.options.headers['x-goog-api-key'], 'fixture-key');
  assert.equal(sent.options.redirect, 'error');
  assert.deepEqual(
    sent.body.generationConfig.responseJsonSchema,
    HUD_SUMMARY_RESPONSE_FORMAT.schema,
  );
  assert.equal(sent.body.generationConfig.responseMimeType, 'application/json');
  assert.match(sent.body.contents[0].parts[0].text, /Mumbai/);
  assert.ok(sent.body.systemInstruction.parts[0].text.length > 0);
});

test('a configured model is used, and an unusable one refused', async () => {
  const chosen = await call({}, { resolveModel: () => 'models/gemini-4-hydrogen' });
  assert.match(chosen.calls[0].url, /\/models\/gemini-4-hydrogen:generateContent$/);
  for (const model of ['gemini-3.8-live', 'not a model']) {
    const refused = await call({}, { resolveModel: () => model });
    assert.equal(refused.status, 503);
    assert.equal(refused.calls.length, 0);
  }
});

test('upstream errors keep their status but never their text', async () => {
  const result = await call(
    {},
    {
      fetchImpl: async () =>
        Response.json(
          { error: { message: 'API key expired for project 123' } },
          { status: 403 },
        ),
    },
  );
  assert.equal(result.status, 403);
  assert.equal(result.json.error, 'Gemini HUD summary request failed');
  assert.ok(!JSON.stringify(result.json).includes('project 123'));
});

test('a failed fetch is a fixed 502', async () => {
  const result = await call(
    {},
    {
      fetchImpl: async () => {
        throw new Error('socket hang up near fixture-key');
      },
    },
  );
  assert.equal(result.status, 502);
  assert.deepEqual(result.json, { error: 'Gemini HUD summary request failed' });
});

test('the per-IP cap applies to paid requests only', async () => {
  const handlerCalls = [];
  const overrides = {
    resolveRateLimit: () => '1',
    fetchImpl: async (url) => {
      handlerCalls.push(url);
      return reply([{ text: '{"summary":"Mumbai","feedState":null}' }]);
    },
  };
  // One handler instance holds the window, as the mounted route does.
  const handler = createGeminiHudSummaryHandler({
    resolveApiKey: () => 'fixture-key',
    ...overrides,
  });
  const statuses = [];
  for (let i = 0; i < 2; i++) {
    const req = new PassThrough();
    req.method = 'POST';
    req.url = '/';
    req.headers = {};
    req.socket = { remoteAddress: '127.0.0.1' };
    const res = new EventEmitter();
    res.setHeader = () => {};
    const done = new Promise((resolve) => {
      res.end = resolve;
    });
    req.end('{}');
    await handler(req, res);
    await done;
    statuses.push(res.statusCode);
  }
  assert.deepEqual(statuses, [200, 429]);
  assert.equal(handlerCalls.length, 1);
});

test('other methods are refused', async () => {
  const result = await call({ method: 'PUT' });
  assert.equal(result.status, 405);
});
