import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_NVIDIA_MODEL, callNvidiaJson } from './nvidia';

const DEPRECATED_MODEL = 'meta/llama-3.1-70b-instruct';
const EXPECTED_MODEL = 'nvidia/nemotron-3.5-bolt-e4b';

const EDGE_FUNCTION_FILES = [
  'src/app/api/functions/classify-document/route.ts',
  'src/app/api/functions/score-candidate/route.ts',
  'src/app/api/functions/semantic-search/route.ts',
];

describe('NVIDIA model configuration', () => {
  it('uses an active default model instead of the deprecated llama-3.1-70b-instruct', () => {
    assert.notEqual(DEFAULT_NVIDIA_MODEL, DEPRECATED_MODEL);
    assert.equal(DEFAULT_NVIDIA_MODEL, EXPECTED_MODEL);
  });

  it('does not reference the deprecated model in edge functions', () => {
    for (const relPath of EDGE_FUNCTION_FILES) {
      const fullPath = path.resolve(process.cwd(), relPath);
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.equal(
        content.includes(DEPRECATED_MODEL),
        false,
        `${relPath} still references deprecated model ${DEPRECATED_MODEL}`
      );
    }
  });

  it('sends DEFAULT_NVIDIA_MODEL in callNvidiaJson when model is omitted', async () => {
    const originalFetch = globalThis.fetch;
    let capturedBody: { model?: string } = {};

    globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      capturedBody = JSON.parse(String(init?.body ?? '{}'));
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"ok": true}' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    try {
      const result = await callNvidiaJson<{ ok: boolean }>({
        apiKey: 'test-key',
        systemMessage: 'sys',
        prompt: 'user',
        temperature: 0.1,
        maxTokens: 64,
      });

      assert.equal(result.ok, true);
      assert.equal(capturedBody.model, EXPECTED_MODEL);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
