import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { API_ERROR_CODES } from '@workbuddy/shared';
import type { Env } from '../config/env.schema.js';

// One turn of the conversation as Gemini wants it ("model" = the assistant).
export interface GeminiTurn {
  role: 'user' | 'model';
  text: string;
}

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 20_000;

// Errors where trying the lighter model again makes sense (busy / overloaded / timeout).
const RETRY_STATUSES = new Set([429, 500, 503, 504]);

class GeminiHttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

// Talks to Google Gemini over its REST API (no extra library needed).
// The API key stays on the server: the browser never sees it.
// Gemini answers in JSON that follows `responseSchema`, so our code can read it safely.
@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  // Ask Gemini; if the main model is busy, try the fallback model once.
  // Both fail → 503 with a friendly message (no silent error: the reason is logged).
  async generateJson(
    systemInstruction: string,
    turns: GeminiTurn[],
    responseSchema: object,
  ): Promise<unknown> {
    const models = [
      this.config.get('GEMINI_MODEL', { infer: true }),
      this.config.get('GEMINI_FALLBACK_MODEL', { infer: true }),
    ];
    for (const [i, model] of models.entries()) {
      try {
        return await this.call(model, systemInstruction, turns, responseSchema);
      } catch (err) {
        const retry =
          i < models.length - 1 &&
          (!(err instanceof GeminiHttpError) || RETRY_STATUSES.has(err.status));
        this.logger.warn(
          `Gemini ${model} failed: ${err instanceof Error ? err.message : String(err)}` +
            (retry ? ' → trying the fallback model' : ''),
        );
        if (!retry) break;
      }
    }
    throw new ServiceUnavailableException({
      message: 'The AI assistant is busy right now. Please try again in a minute.',
      code: API_ERROR_CODES.AI_UNAVAILABLE,
    });
  }

  private async call(
    model: string,
    systemInstruction: string,
    turns: GeminiTurn[],
    responseSchema: object,
  ): Promise<unknown> {
    const res = await fetch(`${API_URL}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.config.get('GEMINI_API_KEY', { infer: true }),
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
        generationConfig: {
          temperature: 0.2, // low = steady, predictable answers
          responseMimeType: 'application/json',
          responseSchema,
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      // Log Google's reason (never the key). Body is cut short to keep logs readable.
      const detail = (await res.text()).slice(0, 300);
      throw new GeminiHttpError(res.status, `HTTP ${res.status}: ${detail}`);
    }

    const body = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!text) throw new Error('Empty answer (maybe blocked by safety filters)');
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new Error(`Answer was not valid JSON: ${text.slice(0, 200)}`);
    }
  }
}
