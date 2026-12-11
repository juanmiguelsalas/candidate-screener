import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AMAZON_NOVA_ENDPOINT,
  AiProvider,
  MISTRAL_ENDPOINT,
  NVIDIA_ENDPOINT,
} from './ai-models';
import { callAiWithFallback, type UserAiSettings } from './ai-provider';

const BASE_OPTS = {
  systemMessage: 'sys',
  prompt: 'user',
  temperature: 0.1,
  maxTokens: 64,
};

describe('AI provider selection and fallback', () => {
  it('uses selected NVIDIA model when NVIDIA is active', async () => {
    const originalFetch = globalThis.fetch;
    let calledUrl = '';
    let calledModel = '';

    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calledUrl = String(url);
      calledModel = JSON.parse(String(init?.body ?? '{}')).model;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"ok": true}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    try {
      const settings: UserAiSettings = {
        aiProvider: AiProvider.NVIDIA,
        nvidiaModel: 'meta/llama-3.3-70b-instruct',
        nvidiaApiKey: 'nvapi-test',
        amazonEnabled: false,
        amazonModel: 'nova-2-lite-v1',
        amazonApiKey: null,
        mistralEnabled: false,
        mistralModel: 'mistral-small-latest',
        mistralApiKey: null,
        euAiOnly: false,
      };

      const res = await callAiWithFallback<{ ok: boolean }>(settings, BASE_OPTS);
      assert.equal(res.data.ok, true);
      assert.equal(res.providerUsed, AiProvider.NVIDIA);
      assert.equal(res.modelUsed, 'meta/llama-3.3-70b-instruct');
      assert.equal(calledUrl, NVIDIA_ENDPOINT);
      assert.equal(calledModel, 'meta/llama-3.3-70b-instruct');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('falls back to Amazon Nova when NVIDIA fails and Amazon is enabled', async () => {
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; model: string }> = [];

    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const targetUrl = String(url);
      const model = JSON.parse(String(init?.body ?? '{}')).model;
      calls.push({ url: targetUrl, model });

      if (targetUrl === NVIDIA_ENDPOINT) {
        return new Response('rate limited', { status: 429 });
      }

      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"ok": true}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    try {
      const settings: UserAiSettings = {
        aiProvider: AiProvider.NVIDIA,
        nvidiaModel: 'nvidia/nemotron-3.5-bolt-e4b',
        nvidiaApiKey: 'nvapi-test',
        amazonEnabled: true,
        amazonModel: 'nova-2-lite-v1',
        amazonApiKey: 'nova-test',
        mistralEnabled: false,
        mistralModel: 'mistral-small-latest',
        mistralApiKey: null,
        euAiOnly: false,
      };

      const res = await callAiWithFallback<{ ok: boolean }>(settings, BASE_OPTS);
      assert.equal(res.data.ok, true);
      assert.equal(res.providerUsed, AiProvider.AMAZON);
      assert.equal(res.modelUsed, 'nova-2-lite-v1');
      assert.equal(calls.length, 2);
      assert.equal(calls[0].url, NVIDIA_ENDPOINT);
      assert.equal(calls[1].url, AMAZON_NOVA_ENDPOINT);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('uses Amazon Nova directly when selected as active provider', async () => {
    const originalFetch = globalThis.fetch;
    let calledUrl = '';

    globalThis.fetch = (async (url: string | URL | Request) => {
      calledUrl = String(url);
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"ok": true}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    try {
      const settings: UserAiSettings = {
        aiProvider: AiProvider.AMAZON,
        nvidiaModel: 'nvidia/nemotron-3.5-bolt-e4b',
        nvidiaApiKey: 'nvapi-test',
        amazonEnabled: true,
        amazonModel: 'nova-2-pro-v1',
        amazonApiKey: 'nova-test',
        mistralEnabled: false,
        mistralModel: 'mistral-small-latest',
        mistralApiKey: null,
        euAiOnly: false,
      };

      const res = await callAiWithFallback<{ ok: boolean }>(settings, BASE_OPTS);
      assert.equal(res.data.ok, true);
      assert.equal(res.providerUsed, AiProvider.AMAZON);
      assert.equal(res.modelUsed, 'nova-2-pro-v1');
      assert.equal(calledUrl, AMAZON_NOVA_ENDPOINT);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('uses Mistral AI (EU) when selected and enabled', async () => {
    const originalFetch = globalThis.fetch;
    let calledUrl = '';

    globalThis.fetch = (async (url: string | URL | Request) => {
      calledUrl = String(url);
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"ok": true}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    try {
      const settings: UserAiSettings = {
        aiProvider: AiProvider.MISTRAL,
        nvidiaModel: 'nvidia/nemotron-3.5-bolt-e4b',
        nvidiaApiKey: 'nvapi-test',
        amazonEnabled: false,
        amazonModel: 'nova-2-lite-v1',
        amazonApiKey: null,
        mistralEnabled: true,
        mistralModel: 'mistral-small-latest',
        mistralApiKey: 'mistral-test',
        euAiOnly: true,
      };

      const res = await callAiWithFallback<{ ok: boolean }>(settings, BASE_OPTS);
      assert.equal(res.data.ok, true);
      assert.equal(res.providerUsed, AiProvider.MISTRAL);
      assert.equal(res.modelUsed, 'mistral-small-latest');
      assert.equal(calledUrl, MISTRAL_ENDPOINT);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('blocks non-EU providers when euAiOnly is true and Mistral is disabled', async () => {
    const settings: UserAiSettings = {
      aiProvider: AiProvider.NVIDIA,
      nvidiaModel: 'nvidia/nemotron-3.5-bolt-e4b',
      nvidiaApiKey: 'nvapi-test',
      amazonEnabled: true,
      amazonModel: 'nova-2-lite-v1',
      amazonApiKey: 'nova-test',
      mistralEnabled: false,
      mistralModel: 'mistral-small-latest',
      mistralApiKey: null,
      euAiOnly: true,
    };

    await assert.rejects(
      () => callAiWithFallback(settings, BASE_OPTS),
      /EU AI Restriction Mode is enabled/
    );
  });
});
