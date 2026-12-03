import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../config/env.schema.js';
import { GeminiService } from './gemini.service.js';

// A fake config (no real key needed) and a fake fetch (no real calls to Google).
const config = {
  get: (key: string) =>
    ({
      GEMINI_API_KEY: 'test-key',
      GEMINI_MODEL: 'main',
      GEMINI_FALLBACK_MODEL: 'lite',
    })[key],
} as unknown as ConfigService<Env, true>;

const ok = (json: object) =>
  new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }],
    }),
  );
const fail = (status: number) => new Response('{"error":{}}', { status });

function mockFetch(...answers: Response[]) {
  const fn = vi.fn<typeof fetch>();
  for (const a of answers) fn.mockResolvedValueOnce(a);
  vi.stubGlobal('fetch', fn);
  return fn;
}
const modelsCalled = (fn: ReturnType<typeof mockFetch>) =>
  fn.mock.calls.map(([url]) => (url as string).split('/').pop()?.split(':')[0]);

describe('GeminiService — retries and fallback', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const ask = () =>
    new GeminiService(config).generateJson(
      'system',
      [{ role: 'user', text: 'hi' }],
      {},
    );

  it('asks with low thinking and returns the JSON answer', async () => {
    const fn = mockFetch(ok({ reply: 'hello' }));
    await expect(ask()).resolves.toEqual({ reply: 'hello' });
    const body = JSON.parse(fn.mock.calls[0][1]?.body as string) as {
      generationConfig: { thinkingConfig: { thinkingLevel: string } };
    };
    expect(body.generationConfig.thinkingConfig.thinkingLevel).toBe('low');
  });

  it('main model busy (503) → waits and tries it once more', async () => {
    vi.useFakeTimers();
    const fn = mockFetch(fail(503), ok({ reply: 'second try' }));
    const result = ask();
    await vi.runAllTimersAsync();
    await expect(result).resolves.toEqual({ reply: 'second try' });
    expect(modelsCalled(fn)).toEqual(['main', 'main']);
  });

  it('main model busy twice → the fallback model answers', async () => {
    vi.useFakeTimers();
    const fn = mockFetch(fail(503), fail(503), ok({ reply: 'lite' }));
    const result = ask();
    await vi.runAllTimersAsync();
    await expect(result).resolves.toEqual({ reply: 'lite' });
    expect(modelsCalled(fn)).toEqual(['main', 'main', 'lite']);
  });

  it('quota used up (429) → straight to the fallback model', async () => {
    const fn = mockFetch(fail(429), ok({ reply: 'lite' }));
    await expect(ask()).resolves.toEqual({ reply: 'lite' });
    expect(modelsCalled(fn)).toEqual(['main', 'lite']);
  });

  it('a wrong request (400) is not retried → friendly 503', async () => {
    const fn = mockFetch(fail(400));
    await expect(ask()).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(modelsCalled(fn)).toEqual(['main']);
  });

  it('everything fails → friendly 503', async () => {
    vi.useFakeTimers();
    mockFetch(fail(503), fail(503), fail(503));
    const result = ask();
    const check = expect(result).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await vi.runAllTimersAsync();
    await check;
  });
});
