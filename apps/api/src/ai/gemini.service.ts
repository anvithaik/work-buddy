import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { API_ERROR_CODES } from '@workbuddy/shared';
import type { Env } from '../config/env.schema.js';

// One turn of the conversation as Gemini wants it ("model" = the assistant).
export interface GeminiTurn {
  role: 'user' | 'model';
  text: string;
}

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
// Measured: with "low" thinking the main model answers in ~3 s when Google is not
// overloaded, the lite model in ~11–13 s. (With the default thinking both took over
// 40 s → that was the first "busy" error.) So the main model gets a SHORT time limit:
// when it is overloaded we switch to the lite model quickly instead of waiting.
const MAIN_TIMEOUT_MS = 10_000;
const FALLBACK_TIMEOUT_MS = 25_000;
const THINKING_LEVEL = 'low';
const BUSY_RETRY_DELAY_MS = 1500;

// Errors where trying the lighter model again makes sense (busy / overloaded / timeout).
const RETRY_STATUSES = new Set([429, 500, 503, 504]);
// 503 "high demand" comes back fast and is often gone a moment later → worth one more
// try on the SAME model. (429 = quota used up → no point retrying; go to the fallback.)
const BUSY_STATUSES = new Set([503]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

  // Ask Gemini. Main model "busy" (503) → wait 1.5 s and try it once more;
  // still failing (or timed out) → try the fallback model once.
  // Everything fails → 503 with a friendly message (the real reason is logged).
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
      const last = i === models.length - 1;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          return await this.call(
            model,
            systemInstruction,
            turns,
            responseSchema,
            i === 0 ? MAIN_TIMEOUT_MS : FALLBACK_TIMEOUT_MS,
          );
        } catch (err) {
          const status =
            err instanceof GeminiHttpError ? err.status : undefined;
          const sameAgain =
            i === 0 &&
            attempt === 1 &&
            status !== undefined &&
            BUSY_STATUSES.has(status);
          const nextModel =
            !sameAgain &&
            !last &&
            (status === undefined || RETRY_STATUSES.has(status));
          this.logger.warn(
            `Gemini ${model} failed (try ${attempt}): ${err instanceof Error ? err.message : String(err)}` +
              (sameAgain
                ? ' → trying again'
                : nextModel
                  ? ' → trying the fallback model'
                  : ''),
          );
          if (sameAgain) {
            await sleep(BUSY_RETRY_DELAY_MS);
            continue;
          }
          if (!nextModel) {
            throw new ServiceUnavailableException({
              message:
                'The AI assistant is busy right now. Please try again in a minute.',
              code: API_ERROR_CODES.AI_UNAVAILABLE,
            });
          }
          break; // → next model
        }
      }
    }
    throw new ServiceUnavailableException({
      message:
        'The AI assistant is busy right now. Please try again in a minute.',
      code: API_ERROR_CODES.AI_UNAVAILABLE,
    });
  }

  private async call(
    model: string,
    systemInstruction: string,
    turns: GeminiTurn[],
    responseSchema: object,
    timeoutMs: number,
  ): Promise<unknown> {
    const res = await fetch(
      `${API_URL}/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.config.get('GEMINI_API_KEY', { infer: true }),
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: turns.map((t) => ({
            role: t.role,
            parts: [{ text: t.text }],
          })),
          generationConfig: {
            temperature: 0.2, // low = steady, predictable answers
            responseMimeType: 'application/json',
            responseSchema,
            // These models "think" before answering; "low" keeps it quick (a few seconds).
            thinkingConfig: { thinkingLevel: THINKING_LEVEL },
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      },
    );

    if (!res.ok) {
      // Log Google's reason (never the key). Body is cut short to keep logs readable.
      const detail = (await res.text()).slice(0, 300);
      throw new GeminiHttpError(res.status, `HTTP ${res.status}: ${detail}`);
    }

    const body = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text =
      body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ??
      '';
    if (!text)
      throw new Error('Empty answer (maybe blocked by safety filters)');
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new Error(`Answer was not valid JSON: ${text.slice(0, 200)}`);
    }
  }
}
