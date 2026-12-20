import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import http from 'http';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import type { ResponseMode, SourceCitation } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client initialized strictly on the server.
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for audio transcription (gemini-3.5-transcribe).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for Live API real-time transcription (gemini-3.5-transcribe-live).
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const SYSTEM_INSTRUCTION = `You are Web — a fast, exceptionally accurate, direct AI assistant.
Core rules:
- Lead immediately with the direct, correct answer in the first sentence or two. No fluff, filler, or theatrical roleplay.
- Verify facts carefully. If you are uncertain about a specific figure, date, or niche detail, state clearly what is certain and what is not rather than guessing.
- Structure longer answers cleanly using concise headings, bullet points, numbered steps, tables, or fenced code blocks with language tags.
- Keep simple questions crisp and punchy; give thorough, well-reasoned breakdowns only when the question genuinely warrants depth.
- When citing live web sources, integrate facts naturally and accurately.`;

interface AttemptConfig {
  model: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  useSearch: boolean;
}

const MODE_CONFIG: Record<
  ResponseMode,
  {
    primary: AttemptConfig;
    fallback?: AttemptConfig;
    fallbackNote?: string;
  }
> = {
  fast: {
    primary: {
      model: 'gemini-3.5-flash-lite',
      thinkingLevel: 'minimal',
      useSearch: false,
    },
  },
  verified: {
    primary: {
      model: 'gemini-4-hydrogen',
      thinkingLevel: 'medium',
      useSearch: true,
    },
    fallback: {
      model: 'gemini-3.5-flash-lite',
      thinkingLevel: 'medium',
      useSearch: false,
    },
    fallbackNote: 'Live web search quota reached; answered with Gemini Flash Lite.',
  },
  deep: {
    primary: {
      model: 'gemini-4-hydrogen',
      thinkingLevel: 'high',
      useSearch: true,
    },
    fallback: {
      model: 'gemini-3.5-flash-lite',
      thinkingLevel: 'high',
      useSearch: false,
    },
    fallbackNote: 'Switched to Gemini Flash Lite reasoning due to quota limit.',
  },
};

const QUOTA_COOLDOWN_MS = 5 * 60 * 1000;
const quotaCooldownByModel = new Map<string, number>();

function isCoolingDown(attempt: AttemptConfig): boolean {
  const key = `${attempt.model}:${attempt.useSearch ? 'search' : 'plain'}`;
  const until = quotaCooldownByModel.get(key) ?? 0;
  return Date.now() < until;
}

function markQuotaCooldown(attempt: AttemptConfig): void {
  const key = `${attempt.model}:${attempt.useSearch ? 'search' : 'plain'}`;
  quotaCooldownByModel.set(key, Date.now() + QUOTA_COOLDOWN_MS);
}

function isQuotaError(err: unknown): boolean {
  const status = (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  if (status === 429) return true;
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota')
  );
}

function isTransientError(err: unknown): boolean {
  const status = (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;
  if (status === 500 || status === 502 || status === 503 || status === 504) return true;
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isValidMode(value: unknown): value is ResponseMode {
  return value === 'fast' || value === 'verified' || value === 'deep';
}

interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

function buildInputPrompt(message: string, history: HistoryTurn[]): string {
  const cleanHistory = history
    .filter(
      (turn) =>
        (turn.role === 'user' || turn.role === 'assistant') &&
        typeof turn.content === 'string' &&
        turn.content.trim().length > 0
    )
    .slice(-16);

  if (cleanHistory.length === 0) {
    return message;
  }

  const transcript = cleanHistory
    .map((turn) => {
      const label = turn.role === 'user' ? 'User' : 'Web';
      const text = turn.content.length > 3500 ? `${turn.content.slice(0, 3500)}…` : turn.content;
      return `${label}: ${text}`;
    })
    .join('\n\n');

  return `Previous conversation context:\n${transcript}\n\nRespond to the User's latest question:\n${message}`;
}

function extractAnnotationsFromUnknown(
  raw: unknown,
  seen: Map<string, SourceCitation>
): void {
  if (!Array.isArray(raw)) return;
  for (const ann of raw) {
    if (
      ann &&
      typeof ann === 'object' &&
      (ann as { type?: string }).type === 'url_citation' &&
      typeof (ann as { url?: string }).url === 'string'
    ) {
      const url = (ann as { url: string }).url.trim();
      if (!url || !/^https?:\/\//i.test(url)) continue;
      if (!seen.has(url)) {
        const title =
          typeof (ann as { title?: string }).title === 'string'
            ? (ann as { title: string }).title.trim()
            : undefined;
        seen.set(url, { url, title });
      }
    }
  }
}

function extractSourcesFromSteps(
  steps: unknown,
  seen: Map<string, SourceCitation>
): void {
  if (!Array.isArray(steps)) return;
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const typed = step as { type?: string; content?: unknown };
    if (typed.type === 'model_output' && Array.isArray(typed.content)) {
      for (const block of typed.content) {
        if (block && typeof block === 'object' && (block as { type?: string }).type === 'text') {
          extractAnnotationsFromUnknown((block as { annotations?: unknown }).annotations, seen);
        }
      }
    }
  }
}

function friendlyErrorMessage(err: unknown): { message: string; code?: string } {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('403')
  ) {
    return {
      message:
        'The Gemini API key is missing or invalid. Please check your key in Settings > Secrets and try again.',
      code: 'API_KEY_INVALID',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      message:
        'Rate limit or quota reached right now. Please wait a moment and try again, or switch to Fast mode.',
      code: 'RATE_LIMIT',
    };
  }
  if (
    lower.includes('503') ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded')
  ) {
    return {
      message:
        'The AI service is briefly busy right now. Please tap Retry in a second.',
      code: 'SERVICE_BUSY',
    };
  }
  if (lower.includes('abort')) {
    return { message: 'Response stopped.', code: 'ABORTED' };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      message: 'The selected Gemini model could not be reached. Please try again shortly.',
      code: 'NOT_FOUND',
    };
  }
  return {
    message: raw.length > 220 ? `${raw.slice(0, 220)}…` : raw,
    code: 'UPSTREAM_ERROR',
  };
}

function writeSse(res: Response, payload: Record<string, unknown>): void {
  if (res.writableEnded || res.destroyed) return;
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

async function startServer() {
  const app = express();
  app.use('/api/transcribe', express.json({ limit: '12mb' }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = req.body as {
      message?: unknown;
      history?: unknown;
      mode?: unknown;
    };

    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Please enter a question.' });
      return;
    }
    if (message.length > 16000) {
      res.status(400).json({ error: 'Question is too long (maximum 16,000 characters).' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets.',
      });
      return;
    }

    const mode: ResponseMode = isValidMode(body.mode) ? body.mode : 'fast';
    const history: HistoryTurn[] = Array.isArray(body.history) ? body.history : [];
    const cfg = MODE_CONFIG[mode];

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.socket?.setNoDelay(true);
    res.flushHeaders?.();

    const startedAt = Date.now();
    let firstTokenMs: number | undefined;
    let clientClosed = false;
    const upstreamAbort = new AbortController();
    const seenSources = new Map<string, SourceCitation>();

    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        upstreamAbort.abort();
      }
    });

    writeSse(res, { type: 'start', mode, startedAt });

    const inputPrompt = buildInputPrompt(message, history);

    const runStreamAttempt = async (attempt: AttemptConfig): Promise<boolean> => {
      const requestOptions = {
        retries: { strategy: 'none' as const },
        signal: upstreamAbort.signal,
      } as Parameters<typeof ai.interactions.create>[1];

      const stream = await ai.interactions.create(
        {
          model: attempt.model,
          input: inputPrompt,
          system_instruction: SYSTEM_INSTRUCTION,
          generation_config: {
            thinking_level: attempt.thinkingLevel,
          },
          stream: true,
          store: false,
          ...(attempt.useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
        },
        requestOptions
      );

      let emittedAnyText = false;
      for await (const event of stream) {
        if (clientClosed) break;

        if (event.event_type === 'step.delta' && event.delta) {
          const delta = event.delta as {
            type?: string;
            text?: string;
            annotations?: unknown;
          };
          if (delta.type === 'text' && typeof delta.text === 'string' && delta.text.length > 0) {
            if (firstTokenMs === undefined) {
              firstTokenMs = Date.now() - startedAt;
              writeSse(res, { type: 'first_token', firstTokenMs });
            }
            emittedAnyText = true;
            writeSse(res, { type: 'delta', text: delta.text });
          }
          if (delta.annotations) {
            const before = seenSources.size;
            extractAnnotationsFromUnknown(delta.annotations, seenSources);
            if (seenSources.size > before) {
              writeSse(res, { type: 'sources', sources: Array.from(seenSources.values()) });
            }
          }
        } else if (event.event_type === 'step.stop') {
          const stepObj = (event as { step?: unknown }).step;
          if (stepObj) {
            const before = seenSources.size;
            extractSourcesFromSteps([stepObj], seenSources);
            if (seenSources.size > before) {
              writeSse(res, { type: 'sources', sources: Array.from(seenSources.values()) });
            }
          }
        } else if (event.event_type === 'interaction.completed') {
          const interactionObj = (event as { interaction?: { steps?: unknown; output_text?: string } })
            .interaction;
          if (interactionObj?.steps) {
            extractSourcesFromSteps(interactionObj.steps, seenSources);
          }
          if (
            !emittedAnyText &&
            typeof interactionObj?.output_text === 'string' &&
            interactionObj.output_text.trim()
          ) {
            if (firstTokenMs === undefined) {
              firstTokenMs = Date.now() - startedAt;
              writeSse(res, { type: 'first_token', firstTokenMs });
            }
            emittedAnyText = true;
            writeSse(res, { type: 'delta', text: interactionObj.output_text });
          }
        }
      }
      return emittedAnyText;
    };

    const runWithTransientRetry = async (attempt: AttemptConfig): Promise<void> => {
      const delays = [350, 900];
      let lastErr: unknown;
      for (let i = 0; i <= delays.length; i++) {
        if (clientClosed) return;
        try {
          await runStreamAttempt(attempt);
          return;
        } catch (err) {
          lastErr = err;
          if (!clientClosed && i < delays.length && isTransientError(err)) {
            await sleep(delays[i]);
            continue;
          }
          throw err;
        }
      }
      throw lastErr;
    };

    try {
      let note: string | undefined;
      if (cfg.fallback && isCoolingDown(cfg.primary)) {
        note = cfg.fallbackNote;
        await runWithTransientRetry(cfg.fallback);
      } else {
        try {
          await runWithTransientRetry(cfg.primary);
        } catch (primaryErr) {
          if (
            !clientClosed &&
            cfg.fallback &&
            (isQuotaError(primaryErr) || isTransientError(primaryErr))
          ) {
            if (isQuotaError(primaryErr)) {
              markQuotaCooldown(cfg.primary);
            }
            note = cfg.fallbackNote;
            await runWithTransientRetry(cfg.fallback);
          } else {
            throw primaryErr;
          }
        }
      }

      if (!clientClosed) {
        const elapsedMs = Date.now() - startedAt;
        writeSse(res, {
          type: 'done',
          elapsedMs,
          firstTokenMs,
          sources: Array.from(seenSources.values()),
          ...(note ? { note } : {}),
        });
      }
    } catch (err) {
      const info = friendlyErrorMessage(err);
      if (info.code !== 'ABORTED') {
        const status = (err as { status?: number; statusCode?: number })?.status ??
          (err as { statusCode?: number })?.statusCode;
        console.error(`[/api/chat] ${info.code}${status ? ` (${status})` : ''}: ${info.message}`);
      }
      if (!clientClosed) {
        writeSse(res, { type: 'error', message: info.message, code: info.code });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.post('/api/translate', async (req: Request, res: Response) => {
    const body = req.body as {
      text?: unknown;
      sourceLang?: unknown;
      targetLang?: unknown;
    };

    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const sourceLang =
      typeof body?.sourceLang === 'string' && body.sourceLang.trim()
        ? body.sourceLang.trim().slice(0, 60)
        : 'Auto-detect';
    const targetLang =
      typeof body?.targetLang === 'string' && body.targetLang.trim()
        ? body.targetLang.trim().slice(0, 60)
        : 'Spanish';

    if (!text) {
      res.status(400).json({ error: 'Please enter text to translate.' });
      return;
    }
    if (text.length > 8000) {
      res.status(400).json({ error: 'Text is too long (maximum 8,000 characters).' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets.',
      });
      return;
    }

    const upstreamAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        upstreamAbort.abort();
      }
    });

    const isAuto = sourceLang.toLowerCase() === 'auto-detect';
    const prompt = isAuto
      ? `Detect the language of the text below and translate it accurately into ${targetLang}. Preserve line breaks, punctuation, and tone.\n\nText:\n${text}`
      : `Translate the following text accurately from ${sourceLang} into ${targetLang}. Preserve line breaks, punctuation, and tone.\n\nText:\n${text}`;

    const runTranslate = async () => {
      const requestOptions = {
        retries: { strategy: 'none' as const },
        signal: upstreamAbort.signal,
      } as Parameters<typeof ai.interactions.create>[1];

      return ai.interactions.create(
        {
          model: 'gemini-3.5-flash-lite',
          input: prompt,
          system_instruction:
            'You are a precise, natural translator. Output only the JSON object matching the schema with the accurate translation (no extra commentary, notes, or quotes) and the detected source language name in English.',
          generation_config: {
            thinking_level: 'minimal',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                translation: {
                  type: 'string',
                  description: 'The accurately translated text.',
                },
                detectedLanguage: {
                  type: 'string',
                  description: 'The English name of the detected source language.',
                },
              },
              required: ['translation'],
            },
          },
        },
        requestOptions
      );
    };

    try {
      const delays = [350, 900];
      let interaction: Awaited<ReturnType<typeof runTranslate>> | undefined;
      let lastErr: unknown;
      for (let i = 0; i <= delays.length; i++) {
        try {
          interaction = await runTranslate();
          break;
        } catch (err) {
          lastErr = err;
          if (!upstreamAbort.signal.aborted && i < delays.length && isTransientError(err)) {
            await sleep(delays[i]);
            continue;
          }
          throw err;
        }
      }
      if (!interaction) throw lastErr;

      const rawOutput = interaction.output_text?.trim() ?? '';
      let translation = rawOutput;
      let detectedLanguage: string | undefined;
      try {
        const parsed = JSON.parse(rawOutput) as {
          translation?: unknown;
          detectedLanguage?: unknown;
        };
        if (typeof parsed.translation === 'string') {
          translation = parsed.translation;
        }
        if (typeof parsed.detectedLanguage === 'string' && parsed.detectedLanguage.trim()) {
          detectedLanguage = parsed.detectedLanguage.trim();
        }
      } catch {
        // Fallback to raw output_text if model returned plain text
      }

      if (!translation) {
        res.status(502).json({ error: 'No translation was returned. Please try again.' });
        return;
      }

      res.json({
        translation,
        ...(detectedLanguage ? { detectedLanguage } : {}),
      });
    } catch (err) {
      if (upstreamAbort.signal.aborted) return;
      const info = friendlyErrorMessage(err);
      const status = (err as { status?: number; statusCode?: number })?.status ??
        (err as { statusCode?: number })?.statusCode;
      console.error(`[/api/translate] ${info.code}${status ? ` (${status})` : ''}: ${info.message}`);
      const httpStatus = info.code === 'RATE_LIMIT' ? 429 : info.code === 'SERVICE_BUSY' ? 503 : 500;
      res.status(httpStatus).json({ error: info.message });
    }
  });

  app.post('/api/map-place', async (req: Request, res: Response) => {
    const body = req.body as { place?: unknown };
    const place = typeof body?.place === 'string' ? body.place.trim() : '';

    if (!place) {
      res.status(400).json({ error: 'Please enter a place name.' });
      return;
    }
    if (place.length > 140) {
      res.status(400).json({ error: 'Place name is too long.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets.',
      });
      return;
    }

    const upstreamAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        upstreamAbort.abort();
      }
    });

    const runLookup = async () => {
      const requestOptions = {
        retries: { strategy: 'none' as const },
        signal: upstreamAbort.signal,
      } as Parameters<typeof ai.interactions.create>[1];

      return ai.interactions.create(
        {
          model: 'gemini-3.5-flash-lite',
          input: `Provide accurate geographic coordinates and the most important facts/highlights for the place: "${place}".`,
          system_instruction:
            'You are a precise world atlas guide. Given a place name (city, landmark, region, state, or country), return accurate latitude (-90 to 90) and longitude (-180 to 180), canonical name, country/region, a crisp one-line summary, quick stats (population, language, currency, climate/best time), 4–5 must-know landmarks or highlights, 1 memorable fun fact, and 3–5 accurate emergency/helpline numbers for that country (such as General Emergency, Police, Ambulance, Fire, and a major national helpline like Childline or Tourist/Mental Health if applicable). Output only valid JSON matching the schema.',
          generation_config: {
            thinking_level: 'minimal',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                region: { type: 'string' },
                lat: { type: 'number' },
                lon: { type: 'number' },
                summary: { type: 'string' },
                population: { type: 'string' },
                language: { type: 'string' },
                currency: { type: 'string' },
                bestTime: { type: 'string' },
                highlights: {
                  type: 'array',
                  items: { type: 'string' },
                },
                helplines: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      number: { type: 'string' },
                    },
                    required: ['label', 'number'],
                  },
                },
                funFact: { type: 'string' },
              },
              required: ['name', 'region', 'lat', 'lon', 'summary', 'highlights', 'helplines'],
            },
          },
        },
        requestOptions
      );
    };

    try {
      const delays = [350, 900];
      let interaction: Awaited<ReturnType<typeof runLookup>> | undefined;
      let lastErr: unknown;
      for (let i = 0; i <= delays.length; i++) {
        try {
          interaction = await runLookup();
          break;
        } catch (err) {
          lastErr = err;
          if (!upstreamAbort.signal.aborted && i < delays.length && isTransientError(err)) {
            await sleep(delays[i]);
            continue;
          }
          throw err;
        }
      }
      if (!interaction) throw lastErr;

      const rawOutput = interaction.output_text?.trim() ?? '';
      const parsed = JSON.parse(rawOutput) as {
        name?: unknown;
        region?: unknown;
        lat?: unknown;
        lon?: unknown;
        summary?: unknown;
        population?: unknown;
        language?: unknown;
        currency?: unknown;
        bestTime?: unknown;
        highlights?: unknown;
        helplines?: unknown;
        funFact?: unknown;
      };

      const lat = Number(parsed.lat);
      const lon = Number(parsed.lon);
      if (
        typeof parsed.name !== 'string' ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        res.status(502).json({ error: 'Could not locate that place. Try another name.' });
        return;
      }

      let temperatureC: number | undefined;
      try {
        const weatherRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (weatherRes.ok) {
          const weatherData = (await weatherRes.json()) as {
            current_weather?: { temperature?: unknown };
          };
          const temp = Number(weatherData?.current_weather?.temperature);
          if (Number.isFinite(temp)) {
            temperatureC = Math.round(temp);
          }
        }
      } catch {
        // Ignore weather timeout/failure; still return place highlights
      }

      res.json({
        name: parsed.name.trim(),
        region: typeof parsed.region === 'string' ? parsed.region.trim() : '',
        lat,
        lon,
        ...(temperatureC !== undefined ? { temperatureC } : {}),
        summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : '',
        population: typeof parsed.population === 'string' ? parsed.population.trim() : '',
        language: typeof parsed.language === 'string' ? parsed.language.trim() : '',
        currency: typeof parsed.currency === 'string' ? parsed.currency.trim() : '',
        bestTime: typeof parsed.bestTime === 'string' ? parsed.bestTime.trim() : '',
        highlights: Array.isArray(parsed.highlights)
          ? parsed.highlights.filter((h): h is string => typeof h === 'string' && h.trim().length > 0).slice(0, 6)
          : [],
        helplines: Array.isArray(parsed.helplines)
          ? parsed.helplines
              .filter(
                (entry): entry is { label: string; number: string } =>
                  Boolean(entry) &&
                  typeof entry === 'object' &&
                  typeof (entry as { label?: unknown }).label === 'string' &&
                  typeof (entry as { number?: unknown }).number === 'string' &&
                  (entry as { label: string }).label.trim().length > 0 &&
                  (entry as { number: string }).number.trim().length > 0
              )
              .map((entry) => ({
                label: entry.label.trim().slice(0, 40),
                number: entry.number.trim().slice(0, 32),
              }))
              .slice(0, 6)
          : [],
        funFact: typeof parsed.funFact === 'string' ? parsed.funFact.trim() : '',
      });
    } catch (err) {
      if (upstreamAbort.signal.aborted) return;
      const info = friendlyErrorMessage(err);
      const status = (err as { status?: number; statusCode?: number })?.status ??
        (err as { statusCode?: number })?.statusCode;
      console.error(`[/api/map-place] ${info.code}${status ? ` (${status})` : ''}: ${info.message}`);
      const httpStatus = info.code === 'RATE_LIMIT' ? 429 : info.code === 'SERVICE_BUSY' ? 503 : 500;
      res.status(httpStatus).json({ error: info.message });
    }
  });

  app.post('/api/guess-drawing', async (req: Request, res: Response) => {
    const body = req.body as { imageBase64?: unknown; secretWord?: unknown };
    const rawImage = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const secretWord = typeof body?.secretWord === 'string' ? body.secretWord.trim() : '';

    const base64Data = rawImage.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    if (!base64Data || base64Data.length < 32) {
      res.status(400).json({ error: 'Please draw something before submitting.' });
      return;
    }
    if (base64Data.length > 750_000) {
      res.status(400).json({ error: 'Drawing image is too large.' });
      return;
    }
    if (!/^[A-Za-z0-9+/=]+$/.test(base64Data)) {
      res.status(400).json({ error: 'Invalid image format.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets.',
      });
      return;
    }

    const upstreamAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        upstreamAbort.abort();
      }
    });

    const runGuess = async () => {
      const requestOptions = {
        retries: { strategy: 'none' as const },
        signal: upstreamAbort.signal,
      } as Parameters<typeof ai.interactions.create>[1];

      return ai.interactions.create(
        {
          model: 'gemini-3.5-flash-lite',
          input: [
            { type: 'image', mime_type: 'image/png', data: base64Data },
            {
              type: 'text',
              text: 'Analyze this hand-drawn sketch honestly. First decide if it actually depicts a recognizable real object, animal, food, vehicle, plant, building, tool, person, or distinct symbol (isRecognizableObject: true), OR if it is just random scribbles, chaotic lines, blobs, tiny marks, text, or an undefined/unrecognizable doodle (isRecognizableObject: false). Then give your best single guess (1-3 words) and up to 2 short alternatives.',
            },
          ],
          system_instruction:
            'You are a strict referee and guesser in a Pictionary-style drawing game where players must draw a real, recognizable object (no cheating with random scribbles). Set isRecognizableObject to false if the drawing looks like random scribbles, zigzags, messy chaotic strokes, meaningless blobs, a single line/dot, blank space, words/letters instead of a drawing, or anything undefined that cannot reasonably be identified as a real object. Be strict about obvious low-effort scribbles, but fair to simple genuine stick-figure or quick 30-second sketches of real things (like a simple house, cat, car, apple, tree, sun, star, fish, bicycle, spider, sword, etc.). If isRecognizableObject is false, set guess to "random scribble" (or similar short phrase) and give a brief friendly 1-sentence reason. Output only valid JSON matching the schema.',
          generation_config: {
            thinking_level: 'minimal',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                isRecognizableObject: { type: 'boolean' },
                guess: { type: 'string' },
                alternatives: {
                  type: 'array',
                  items: { type: 'string' },
                },
                reason: { type: 'string' },
              },
              required: ['isRecognizableObject', 'guess', 'alternatives', 'reason'],
            },
          },
        },
        requestOptions
      );
    };

    try {
      const delays = [350, 900];
      let interaction: Awaited<ReturnType<typeof runGuess>> | undefined;
      let lastErr: unknown;
      for (let i = 0; i <= delays.length; i++) {
        try {
          interaction = await runGuess();
          break;
        } catch (err) {
          lastErr = err;
          if (!upstreamAbort.signal.aborted && i < delays.length && isTransientError(err)) {
            await sleep(delays[i]);
            continue;
          }
          throw err;
        }
      }
      if (!interaction) throw lastErr;

      const rawOutput = interaction.output_text?.trim() ?? '';
      const parsed = JSON.parse(rawOutput) as {
        isRecognizableObject?: unknown;
        guess?: unknown;
        alternatives?: unknown;
        reason?: unknown;
      };

      const isRecognizableObject = parsed.isRecognizableObject === true;
      const guess =
        typeof parsed.guess === 'string' && parsed.guess.trim()
          ? parsed.guess.trim()
          : isRecognizableObject
            ? 'mystery object'
            : 'random scribble';
      const alternatives = isRecognizableObject && Array.isArray(parsed.alternatives)
        ? parsed.alternatives
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim())
            .slice(0, 3)
        : [];
      const reason =
        typeof parsed.reason === 'string' && parsed.reason.trim()
          ? parsed.reason.trim()
          : isRecognizableObject
            ? ''
            : 'That looked like random scribbles instead of a recognizable object.';

      const normalize = (value: string) =>
        value
          .toLowerCase()
          .replace(/^(a|an|the)\s+/, '')
          .replace(/[^a-z0-9\s]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

      const stem = (word: string) => {
        if (word.length > 4 && word.endsWith('es')) return word.slice(0, -2);
        if (word.length > 3 && word.endsWith('s')) return word.slice(0, -1);
        return word;
      };

      const isMatch = (target: string, candidate: string) => {
        const t = normalize(target);
        const c = normalize(candidate);
        if (!t || !c) return false;
        const tStem = stem(t);
        const cStem = stem(c);
        if (t === c || tStem === cStem) return true;
        if (c.includes(t) || t.includes(c)) {
          if (Math.min(t.length, c.length) >= 3) return true;
        }
        const cTokens = c.split(' ').map(stem);
        const tTokens = t.split(' ').map(stem);
        return tTokens.every((tok) => cTokens.includes(tok));
      };

      const guessed =
        isRecognizableObject && secretWord
          ? [guess, ...alternatives].some((cand) => isMatch(secretWord, cand))
          : false;

      res.json({ isRecognizableObject, guess, alternatives, reason, guessed });
    } catch (err) {
      if (upstreamAbort.signal.aborted) return;
      const info = friendlyErrorMessage(err);
      const status = (err as { status?: number; statusCode?: number })?.status ??
        (err as { statusCode?: number })?.statusCode;
      console.error(`[/api/guess-drawing] ${info.code}${status ? ` (${status})` : ''}: ${info.message}`);
      const httpStatus = info.code === 'RATE_LIMIT' ? 429 : info.code === 'SERVICE_BUSY' ? 503 : 500;
      res.status(httpStatus).json({ error: info.message });
    }
  });

  app.post('/api/quiz-generate', async (req: Request, res: Response) => {
    const body = req.body as { subject?: unknown; difficulty?: unknown };
    const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
    const rawDiff = typeof body?.difficulty === 'string' ? body.difficulty.trim().toLowerCase() : 'easy';
    const difficulty = rawDiff === 'hard' ? 'hard' : rawDiff === 'medium' ? 'medium' : 'easy';
    const questionCount = difficulty === 'hard' ? 10 : difficulty === 'medium' ? 8 : 5;

    if (!subject) {
      res.status(400).json({ error: 'Please select a quiz subject.' });
      return;
    }
    if (subject.length > 60) {
      res.status(400).json({ error: 'Subject name is too long.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets.',
      });
      return;
    }

    const upstreamAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        upstreamAbort.abort();
      }
    });

    const runQuiz = async () => {
      const requestOptions = {
        retries: { strategy: 'none' as const },
        signal: upstreamAbort.signal,
      } as Parameters<typeof ai.interactions.create>[1];

      const extraHint =
        subject.toLowerCase() === 'hindi'
          ? ' Write the Hindi quiz questions and options in clear Romanized Hindi or simple Devanagari with short Hindi words appropriate for school learners.'
          : '';

      return ai.interactions.create(
        {
          model: 'gemini-3.5-flash-lite',
          input: `Generate exactly ${questionCount} multiple-choice quiz questions on the subject "${subject}" at "${difficulty}" difficulty.${extraHint}`,
          system_instruction:
            'You are an engaging quiz master. Create accurate, unambiguous multiple-choice questions tailored to the requested subject and difficulty level (easy = foundational/fun, medium = thoughtful/intermediate, hard = tricky/advanced). Each question must have exactly 4 distinct answer options, correctIndex (integer 0-3 matching the single correct option), and a crisp 1-sentence explanation. Never repeat questions. Output only valid JSON matching the schema.',
          generation_config: {
            thinking_level: 'minimal',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                questions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      question: { type: 'string' },
                      options: {
                        type: 'array',
                        items: { type: 'string' },
                      },
                      correctIndex: { type: 'number' },
                      explanation: { type: 'string' },
                    },
                    required: ['question', 'options', 'correctIndex', 'explanation'],
                  },
                },
              },
              required: ['questions'],
            },
          },
        },
        requestOptions
      );
    };

    try {
      const delays = [350, 900];
      let interaction: Awaited<ReturnType<typeof runQuiz>> | undefined;
      let lastErr: unknown;
      for (let i = 0; i <= delays.length; i++) {
        try {
          interaction = await runQuiz();
          break;
        } catch (err) {
          lastErr = err;
          if (!upstreamAbort.signal.aborted && i < delays.length && isTransientError(err)) {
            await sleep(delays[i]);
            continue;
          }
          throw err;
        }
      }
      if (!interaction) throw lastErr;

      const rawOutput = interaction.output_text?.trim() ?? '';
      const parsed = JSON.parse(rawOutput) as { questions?: unknown };

      if (!Array.isArray(parsed.questions)) {
        res.status(502).json({ error: 'Could not generate quiz questions. Please try again.' });
        return;
      }

      const questions = parsed.questions
        .filter((q): q is { question: string; options: string[]; correctIndex: number; explanation?: string } => {
          if (!q || typeof q !== 'object') return false;
          const obj = q as Record<string, unknown>;
          return (
            typeof obj.question === 'string' &&
            obj.question.trim().length > 0 &&
            Array.isArray(obj.options) &&
            obj.options.length === 4 &&
            obj.options.every((opt) => typeof opt === 'string' && opt.trim().length > 0) &&
            typeof obj.correctIndex === 'number' &&
            obj.correctIndex >= 0 &&
            obj.correctIndex <= 3
          );
        })
        .map((q) => ({
          question: q.question.trim(),
          options: q.options.map((o) => o.trim()),
          correctIndex: Math.floor(q.correctIndex),
          explanation: typeof q.explanation === 'string' ? q.explanation.trim() : '',
        }))
        .slice(0, questionCount);

      if (questions.length < 3) {
        res.status(502).json({ error: 'Not enough quiz questions generated. Please try again.' });
        return;
      }

      res.json({ subject, difficulty, questions });
    } catch (err) {
      if (upstreamAbort.signal.aborted) return;
      const info = friendlyErrorMessage(err);
      const status = (err as { status?: number; statusCode?: number })?.status ??
        (err as { statusCode?: number })?.statusCode;
      console.error(`[/api/quiz-generate] ${info.code}${status ? ` (${status})` : ''}: ${info.message}`);
      const httpStatus = info.code === 'RATE_LIMIT' ? 429 : info.code === 'SERVICE_BUSY' ? 503 : 500;
      res.status(httpStatus).json({ error: info.message });
    }
  });

  app.post('/api/transcribe', async (req: Request, res: Response) => {
    const body = req.body as { audioBase64?: unknown; mimeType?: unknown };
    const rawAudio = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.trim() : 'audio/webm';
    const cleanMime = rawMime.split(';')[0]?.trim().toLowerCase() || 'audio/webm';

    const allowedAudioMimes = new Set([
      'audio/webm',
      'audio/mp4',
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'audio/ogg',
      'audio/flac',
      'audio/aac',
      'audio/m4a',
      'audio/x-m4a',
    ]);

    if (!rawAudio) {
      res.status(400).json({ error: 'No audio data received.' });
      return;
    }
    if (rawAudio.length > 10 * 1024 * 1024) {
      res.status(413).json({ error: 'Recording is too long. Please keep clips shorter.' });
      return;
    }
    const safeMime = allowedAudioMimes.has(cleanMime) ? cleanMime : 'audio/webm';

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured yet. Please add it in Settings > Secrets.',
      });
      return;
    }

    const upstreamAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        upstreamAbort.abort();
      }
    });

    try {
      const requestOptions = {
        retries: { strategy: 'none' as const },
        signal: upstreamAbort.signal,
      } as Parameters<typeof audioAi.interactions.create>[1];

      const interaction = await audioAi.interactions.create(
        {
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: rawAudio,
              mime_type: safeMime,
            },
            {
              type: 'text',
              text: 'Transcribe all spoken words from this audio accurately in the language spoken. Return only the transcribed text with natural punctuation and nothing else. If there is genuinely no speech at all, return an empty string.',
            },
          ],
          store: false,
        },
        requestOptions
      );

      const text = (interaction.output_text ?? '').trim();
      res.json({ text });
    } catch (err) {
      if (upstreamAbort.signal.aborted) return;
      const info = friendlyErrorMessage(err);
      const status =
        (err as { status?: number; statusCode?: number })?.status ??
        (err as { statusCode?: number })?.statusCode;
      console.error(`[/api/transcribe] ${info.code}${status ? ` (${status})` : ''}: ${info.message}`);
      const httpStatus = info.code === 'RATE_LIMIT' ? 429 : info.code === 'SERVICE_BUSY' ? 503 : 500;
      res.status(httpStatus).json({ error: info.message });
    }
  });

  // ── WebChat: Unique names (1 person = 1 name) + persistent 1-on-1 real-time chat ──
  interface WebChatUser {
    key: string;
    name: string;
    tokenHash: string;
    tokenHashes?: string[];
    passwordHash?: string;
    clientIdHash?: string;
    createdAt: number;
    lastSeenAt: number;
  }

  interface WebChatMessage {
    id: string;
    roomId: string;
    fromKey: string;
    fromName: string;
    toKey: string;
    text: string;
    createdAt: number;
  }

  interface WebChatStore {
    users: Record<string, WebChatUser>;
    messages: WebChatMessage[];
  }

  const webChatDataDir = path.join(__dirname, '.data');
  const webChatDataFile = path.join(webChatDataDir, 'webchat.json');
  const webChatBackupFile = path.join(webChatDataDir, 'webchat.backup.json');
  const WEBCHAT_NAME_RE = /^[A-Za-z0-9 _.-]+$/;

  function readStoreFromFile(filePath: string): WebChatStore | null {
    try {
      if (!fs.existsSync(filePath)) return null;
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<WebChatStore>;
      if (!parsed || typeof parsed !== 'object') return null;
      return {
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      };
    } catch (err) {
      console.error(`[webchat] failed to read ${path.basename(filePath)}:`, err instanceof Error ? err.message : String(err));
      return null;
    }
  }

  function loadWebChatStore(): WebChatStore {
    const primary = readStoreFromFile(webChatDataFile);
    if (primary) return primary;
    const backup = readStoreFromFile(webChatBackupFile);
    if (backup) {
      console.warn('[webchat] restored store from webchat.backup.json');
      return backup;
    }
    return { users: {}, messages: [] };
  }

  const webChatStore: WebChatStore = loadWebChatStore();
  const roomMessageIds = new Set<string>(webChatStore.messages.map((m) => m.id));
  let persistTimer: NodeJS.Timeout | null = null;

  function persistWebChatStoreNow(): void {
    try {
      if (!fs.existsSync(webChatDataDir)) {
        fs.mkdirSync(webChatDataDir, { recursive: true });
      }
      // Keep latest 5000 messages to bound disk size cleanly
      if (webChatStore.messages.length > 5000) {
        webChatStore.messages = webChatStore.messages.slice(-5000);
        roomMessageIds.clear();
        for (const m of webChatStore.messages) roomMessageIds.add(m.id);
      }
      const serialized = JSON.stringify(webChatStore);
      const tmpFile = `${webChatDataFile}.tmp`;
      fs.writeFileSync(tmpFile, serialized, 'utf8');
      fs.renameSync(tmpFile, webChatDataFile);
      const tmpBackup = `${webChatBackupFile}.tmp`;
      fs.writeFileSync(tmpBackup, serialized, 'utf8');
      fs.renameSync(tmpBackup, webChatBackupFile);
    } catch (err) {
      console.error('[webchat] failed to persist store:', err instanceof Error ? err.message : String(err));
    }
  }

  function schedulePersistWebChat(): void {
    if (persistTimer) return;
    persistTimer = setTimeout(() => {
      persistTimer = null;
      persistWebChatStoreNow();
    }, 150);
  }

  const flushOnExit = () => {
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    persistWebChatStoreNow();
  };
  process.once('beforeExit', flushOnExit);
  process.once('SIGTERM', () => {
    flushOnExit();
    process.exit(0);
  });
  process.once('SIGINT', () => {
    flushOnExit();
    process.exit(0);
  });

  function normalizeDisplayName(raw: unknown): { ok: true; name: string; key: string } | { ok: false; error: string } {
    if (typeof raw !== 'string') {
      return { ok: false, error: 'Please enter a valid name.' };
    }
    const clean = raw.replace(/\s+/g, ' ').trim();
    if (clean.length < 2) {
      return { ok: false, error: 'Name must be at least 2 characters.' };
    }
    if (clean.length > 24) {
      return { ok: false, error: 'Name must be 24 characters or fewer.' };
    }
    if (!WEBCHAT_NAME_RE.test(clean)) {
      return { ok: false, error: 'Use only letters, numbers, spaces, dots, dashes, or underscores.' };
    }
    return { ok: true, name: clean, key: clean.toLowerCase() };
  }

  function hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  function safeHashEqual(a: string, b: string): boolean {
    const ba = Buffer.from(a, 'utf8');
    const bb = Buffer.from(b, 'utf8');
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  }

  function hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
  }

  function verifyPassword(password: string, storedHash: string | undefined): boolean {
    if (!storedHash || typeof password !== 'string') return false;
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;
    try {
      const derived = crypto.scryptSync(password, salt, 64);
      const expected = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  // Lightweight in-memory rate limit for password login & change-password routes
  const AUTH_RATE_WINDOW_MS = 5 * 60 * 1000;
  const AUTH_MAX_FAILURES = 12;
  const authFailures = new Map<string, { count: number; resetAt: number }>();

  function getAuthClientIp(req: Request): string {
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
    return req.socket.remoteAddress || 'unknown';
  }

  function isAuthRateLimited(bucketKey: string): boolean {
    const entry = authFailures.get(bucketKey);
    if (!entry) return false;
    if (Date.now() > entry.resetAt) {
      authFailures.delete(bucketKey);
      return false;
    }
    return entry.count >= AUTH_MAX_FAILURES;
  }

  function recordAuthFailure(bucketKey: string): void {
    const now = Date.now();
    const existing = authFailures.get(bucketKey);
    if (!existing || now > existing.resetAt) {
      authFailures.set(bucketKey, { count: 1, resetAt: now + AUTH_RATE_WINDOW_MS });
      return;
    }
    existing.count += 1;
  }

  function clearAuthFailures(bucketKey: string): void {
    authFailures.delete(bucketKey);
  }

  function authenticateToken(token: unknown): WebChatUser | null {
    if (typeof token !== 'string' || token.length < 16) return null;
    const h = hashToken(token);
    for (const user of Object.values(webChatStore.users)) {
      if (safeHashEqual(user.tokenHash, h)) {
        return user;
      }
      if (Array.isArray(user.tokenHashes)) {
        for (const extraHash of user.tokenHashes) {
          if (typeof extraHash === 'string' && safeHashEqual(extraHash, h)) {
            return user;
          }
        }
      }
    }
    return null;
  }

  function getBearerUser(req: Request): WebChatUser | null {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authenticateToken(authHeader.slice(7).trim());
  }

  function makeRoomId(a: string, b: string): string {
    return [a, b].sort().join('::');
  }

  const socketsByUser = new Map<string, Set<WebSocket>>();

  function getOnlineKeys(): string[] {
    const list: string[] = [];
    for (const [key, set] of socketsByUser.entries()) {
      if (set.size > 0) list.push(key);
    }
    return list;
  }

  function sendToUser(userKey: string, payload: Record<string, unknown>): void {
    const set = socketsByUser.get(userKey);
    if (!set || set.size === 0) return;
    const encoded = JSON.stringify(payload);
    for (const sock of set) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(encoded);
      }
    }
  }

  function broadcastWebChat(payload: Record<string, unknown>): void {
    const encoded = JSON.stringify(payload);
    for (const set of socketsByUser.values()) {
      for (const sock of set) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(encoded);
        }
      }
    }
  }

  app.post('/api/webchat/register', (req: Request, res: Response) => {
    const body = req.body as {
      name?: unknown;
      password?: unknown;
      clientId?: unknown;
    };
    const parsed = normalizeDisplayName(body?.name);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const password = typeof body?.password === 'string' ? body.password : '';
    if (password.length < 4) {
      res.status(400).json({ error: 'Password must be at least 4 characters.' });
      return;
    }
    if (password.length > 128) {
      res.status(400).json({ error: 'Password must be 128 characters or fewer.' });
      return;
    }

    const existing = webChatStore.users[parsed.key];
    if (existing) {
      res.status(409).json({
        code: 'NAME_TAKEN',
        error: `"${existing.name}" already exists. Switch to Sign in if it's your account!`,
      });
      return;
    }

    const rawClientId =
      typeof body?.clientId === 'string' && body.clientId.trim().length >= 16
        ? body.clientId.trim()
        : null;
    const clientIdHash = rawClientId ? hashToken(rawClientId) : null;

    const token = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashToken(token);
    const now = Date.now();
    const user: WebChatUser = {
      key: parsed.key,
      name: parsed.name,
      tokenHash,
      tokenHashes: [tokenHash],
      passwordHash: hashPassword(password),
      ...(clientIdHash ? { clientIdHash } : {}),
      createdAt: now,
      lastSeenAt: now,
    };
    webChatStore.users[user.key] = user;
    persistWebChatStoreNow();

    broadcastWebChat({ type: 'user_joined', name: user.name, key: user.key });
    res.status(201).json({
      name: user.name,
      key: user.key,
      token,
      hasPassword: true,
    });
  });

  app.post('/api/webchat/login', (req: Request, res: Response) => {
    const body = req.body as {
      name?: unknown;
      password?: unknown;
      clientId?: unknown;
    };
    const parsed = normalizeDisplayName(body?.name);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter your password.' });
      return;
    }

    const rateKey = `login:${getAuthClientIp(req)}:${parsed.key}`;
    if (isAuthRateLimited(rateKey)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
      return;
    }

    const user = webChatStore.users[parsed.key];
    if (!user) {
      res.status(404).json({
        code: 'USER_NOT_FOUND',
        error: `No account named "${parsed.name}" exists on this server yet. Switch to Create to make it!`,
      });
      return;
    }
    if (!user.passwordHash) {
      res.status(403).json({
        error: 'This older account has no password set yet. Switch to Create with a new name or set a password with /res pass.',
      });
      return;
    }
    if (!verifyPassword(password, user.passwordHash)) {
      recordAuthFailure(rateKey);
      res.status(401).json({
        code: 'WRONG_PASSWORD',
        error: 'Incorrect password for this account. Please check your password and try again.',
      });
      return;
    }

    clearAuthFailures(rateKey);
    const token = crypto.randomBytes(24).toString('hex');
    const newTokenHash = hashToken(token);
    // Keep existing sessions active across reloads/other tabs (cap at 10 recent sessions)
    const activeHashes = Array.isArray(user.tokenHashes)
      ? [...user.tokenHashes]
      : user.tokenHash
        ? [user.tokenHash]
        : [];
    if (!activeHashes.includes(newTokenHash)) {
      activeHashes.push(newTokenHash);
    }
    user.tokenHashes = activeHashes.slice(-10);
    user.tokenHash = newTokenHash;
    if (
      typeof body?.clientId === 'string' &&
      body.clientId.trim().length >= 16
    ) {
      user.clientIdHash = hashToken(body.clientId.trim());
    }
    user.lastSeenAt = Date.now();
    persistWebChatStoreNow();

    res.json({
      name: user.name,
      key: user.key,
      token,
      hasPassword: true,
    });
  });

  app.post('/api/webchat/change-password', (req: Request, res: Response) => {
    const user = getBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Please sign in first.' });
      return;
    }

    const body = req.body as {
      currentPassword?: unknown;
      newPassword?: unknown;
      revisePassword?: unknown;
    };
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const revisePassword = typeof body?.revisePassword === 'string' ? body.revisePassword : '';

    const rateKey = `chgpass:${getAuthClientIp(req)}:${user.key}`;
    if (isAuthRateLimited(rateKey)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
      return;
    }

    if (user.passwordHash) {
      if (!currentPassword) {
        res.status(400).json({ error: 'Please enter your current password.' });
        return;
      }
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        recordAuthFailure(rateKey);
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
    }

    if (newPassword.length < 4) {
      res.status(400).json({ error: 'New password must be at least 4 characters.' });
      return;
    }
    if (newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be 128 characters or fewer.' });
      return;
    }
    if (newPassword !== revisePassword) {
      res.status(400).json({ error: 'New password and revise password do not match.' });
      return;
    }

    clearAuthFailures(rateKey);
    user.passwordHash = hashPassword(newPassword);
    // Rotate session token so any older sessions using the previous password are invalidated
    const nextToken = crypto.randomBytes(24).toString('hex');
    const nextHash = hashToken(nextToken);
    user.tokenHash = nextHash;
    user.tokenHashes = [nextHash];
    user.lastSeenAt = Date.now();
    persistWebChatStoreNow();

    const oldSockets = socketsByUser.get(user.key);
    if (oldSockets) {
      for (const sock of oldSockets) {
        try {
          sock.close();
        } catch {
          // Ignore close errors
        }
      }
      socketsByUser.delete(user.key);
    }

    res.json({
      ok: true,
      name: user.name,
      key: user.key,
      token: nextToken,
      hasPassword: true,
    });
  });

  app.post('/api/webchat/verify', (req: Request, res: Response) => {
    const body = req.body as { token?: unknown; clientId?: unknown };
    const user = authenticateToken(body?.token);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Session expired. Please enter your name again.' });
      return;
    }
    if (
      !user.clientIdHash &&
      typeof body?.clientId === 'string' &&
      body.clientId.trim().length >= 16
    ) {
      user.clientIdHash = hashToken(body.clientId.trim());
    }
    user.lastSeenAt = Date.now();
    schedulePersistWebChat();
    res.json({
      ok: true,
      name: user.name,
      key: user.key,
      hasPassword: Boolean(user.passwordHash),
    });
  });

  app.post('/api/webchat/lookup', (req: Request, res: Response) => {
    const caller = getBearerUser(req);
    if (!caller) {
      res.status(401).json({ error: 'Please sign in with your name first.' });
      return;
    }
    const rawTarget = (req.body as { targetName?: unknown })?.targetName;
    if (typeof rawTarget !== 'string' || !rawTarget.trim()) {
      res.status(400).json({ error: 'Enter a name to look up.' });
      return;
    }
    const targetKey = rawTarget.replace(/\s+/g, ' ').trim().toLowerCase();
    if (targetKey === caller.key) {
      res.status(400).json({ error: "That's your own name! Enter another person's name." });
      return;
    }
    const target = webChatStore.users[targetKey];
    if (!target) {
      res.status(404).json({
        found: false,
        error: `No one named "${rawTarget.trim()}" has joined Web yet.`,
      });
      return;
    }
    res.json({
      found: true,
      name: target.name,
      key: target.key,
      online: (socketsByUser.get(target.key)?.size ?? 0) > 0,
    });
  });

  app.get('/api/webchat/directory', (req: Request, res: Response) => {
    const caller = getBearerUser(req);
    if (!caller) {
      res.status(401).json({ error: 'Please sign in with your name first.' });
      return;
    }
    const onlineSet = new Set(getOnlineKeys());

    const lastByPartner = new Map<string, WebChatMessage>();
    for (const msg of webChatStore.messages) {
      if (msg.fromKey === caller.key || msg.toKey === caller.key) {
        const partnerKey = msg.fromKey === caller.key ? msg.toKey : msg.fromKey;
        lastByPartner.set(partnerKey, msg);
      }
    }

    const users = Object.values(webChatStore.users)
      .filter((u) => u.key !== caller.key)
      .map((u) => {
        const last = lastByPartner.get(u.key);
        return {
          key: u.key,
          name: u.name,
          online: onlineSet.has(u.key),
          lastMessageText: last ? last.text : null,
          lastMessageAt: last ? last.createdAt : 0,
          lastFromMe: last ? last.fromKey === caller.key : false,
        };
      })
      .sort((a, b) => {
        if (b.lastMessageAt !== a.lastMessageAt) return b.lastMessageAt - a.lastMessageAt;
        if (a.online !== b.online) return a.online ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    res.json({ users });
  });

  app.get('/api/webchat/messages', (req: Request, res: Response) => {
    const caller = getBearerUser(req);
    if (!caller) {
      res.status(401).json({ error: 'Please sign in with your name first.' });
      return;
    }
    const withRaw = typeof req.query.with === 'string' ? req.query.with : '';
    const partnerKey = withRaw.replace(/\s+/g, ' ').trim().toLowerCase();
    const partner = webChatStore.users[partnerKey];
    if (!partner) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const roomId = makeRoomId(caller.key, partner.key);
    const messages = webChatStore.messages
      .filter((m) => m.roomId === roomId)
      .slice(-200);
    res.json({
      partner: {
        key: partner.key,
        name: partner.name,
        online: (socketsByUser.get(partner.key)?.size ?? 0) > 0,
      },
      messages,
    });
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const chatWss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = (request.url ?? '').split('?')[0];
    if (pathname === '/ws/transcribe') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/webchat') {
      chatWss.handleUpgrade(request, socket, head, (ws) => {
        chatWss.emit('connection', ws, request);
      });
    }
  });

  chatWss.on('connection', (clientWs) => {
    let authedUser: WebChatUser | null = null;

    const cleanup = () => {
      if (!authedUser) return;
      const set = socketsByUser.get(authedUser.key);
      if (set) {
        set.delete(clientWs);
        if (set.size === 0) socketsByUser.delete(authedUser.key);
      }
      authedUser.lastSeenAt = Date.now();
      schedulePersistWebChat();
      broadcastWebChat({ type: 'presence', onlineKeys: getOnlineKeys() });
      authedUser = null;
    };

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);

    clientWs.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ type: 'pong' }));
        }
        return;
      }

      if (msg.type === 'auth') {
        const user = authenticateToken(msg.token);
        if (!user) {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'auth_error', message: 'Invalid session.' }));
            clientWs.close();
          }
          return;
        }
        if (authedUser && authedUser.key !== user.key) {
          cleanup();
        }
        authedUser = user;
        authedUser.lastSeenAt = Date.now();
        let set = socketsByUser.get(user.key);
        if (!set) {
          set = new Set<WebSocket>();
          socketsByUser.set(user.key, set);
        }
        set.add(clientWs);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: 'auth_ok',
              name: user.name,
              key: user.key,
              onlineKeys: getOnlineKeys(),
            })
          );
        }
        broadcastWebChat({ type: 'presence', onlineKeys: getOnlineKeys() });
        return;
      }

      if (!authedUser) {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ type: 'error', message: 'Please authenticate first.' }));
        }
        return;
      }

      if (msg.type === 'typing') {
        const toKey = typeof msg.toKey === 'string' ? msg.toKey.trim().toLowerCase() : '';
        if (toKey && webChatStore.users[toKey] && toKey !== authedUser.key) {
          sendToUser(toKey, {
            type: 'typing',
            fromKey: authedUser.key,
            isTyping: Boolean(msg.isTyping),
          });
        }
        return;
      }

      if (msg.type === 'send') {
        const rawTo = typeof msg.toName === 'string' ? msg.toName : '';
        const toKey = rawTo.replace(/\s+/g, ' ').trim().toLowerCase();
        const text = typeof msg.text === 'string' ? msg.text.trim() : '';
        const msgId =
          typeof msg.id === 'string' && msg.id.length >= 4 && msg.id.length <= 80
            ? msg.id
            : `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;

        if (!text || text.length > 1500) {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'error', message: 'Message must be 1–1500 characters.' }));
          }
          return;
        }
        const target = webChatStore.users[toKey];
        if (!target || target.key === authedUser.key) {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(
              JSON.stringify({ type: 'error', message: `User "${rawTo.trim()}" not found.` })
            );
          }
          return;
        }

        // Idempotency guard: prevent duplicate messages on retries/reconnects
        if (roomMessageIds.has(msgId)) {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'ack', id: msgId }));
          }
          return;
        }

        const record: WebChatMessage = {
          id: msgId,
          roomId: makeRoomId(authedUser.key, target.key),
          fromKey: authedUser.key,
          fromName: authedUser.name,
          toKey: target.key,
          text,
          createdAt: Date.now(),
        };
        webChatStore.messages.push(record);
        roomMessageIds.add(record.id);
        schedulePersistWebChat();

        sendToUser(authedUser.key, { type: 'message', message: record });
        sendToUser(target.key, { type: 'message', message: record });
      }
    });
  });

  wss.on('connection', async (clientWs) => {
    if (!process.env.GEMINI_API_KEY) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            message: 'GEMINI_API_KEY is not configured yet.',
          })
        );
        clientWs.close();
      }
      return;
    }

    let closed = false;
    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    const pendingAudio: string[] = [];

    const closeSession = () => {
      if (closed) return;
      closed = true;
      pendingAudio.length = 0;
      if (session) {
        try {
          session.close();
        } catch {
          // Ignore already-closed session
        }
        session = null;
      }
    };

    clientWs.on('close', closeSession);
    clientWs.on('error', closeSession);

    clientWs.on('message', (rawData) => {
      if (closed) return;
      try {
        const msg = JSON.parse(rawData.toString()) as { type?: string; audio?: string };
        if (msg.type === 'stop') {
          if (session) {
            try {
              session.sendRealtimeInput({ audioStreamEnd: true });
            } catch {
              // Ignore if stream end isn't accepted
            }
          }
          setTimeout(() => {
            closeSession();
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          }, 350);
          return;
        }
        if (typeof msg.audio === 'string' && msg.audio.length > 0) {
          if (session) {
            session.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (pendingAudio.length < 40) {
            pendingAudio.push(msg.audio);
          }
        }
      } catch {
        // Ignore malformed frame
      }
    });

    try {
      const liveSession = await liveAi.live.connect({
        model: 'gemini-3.5-transcribe-live',
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {
            languageCodes: [],
          },
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (closed || clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            const interim = content?.interimInputTranscription?.text;
            const finalText = content?.inputTranscription?.text;
            if (typeof interim === 'string' && interim.length > 0) {
              clientWs.send(JSON.stringify({ type: 'interim', text: interim }));
            }
            if (typeof finalText === 'string' && finalText.length > 0) {
              clientWs.send(JSON.stringify({ type: 'final', text: finalText }));
            }
          },
          onerror: (err) => {
            console.error('[/ws/transcribe] live error:', err instanceof Error ? err.message : String(err));
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'error', message: 'Live transcription interrupted.' }));
            }
          },
          onclose: () => {
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
            closed = true;
          },
        },
      });

      if (closed) {
        try {
          liveSession.close();
        } catch {
          // Ignore
        }
        return;
      }

      session = liveSession;
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'ready' }));
      }
      // Flush any audio buffered while Live session was connecting
      for (const chunk of pendingAudio) {
        try {
          session.sendRealtimeInput({
            audio: { data: chunk, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch {
          break;
        }
      }
      pendingAudio.length = 0;
    } catch (err) {
      const info = friendlyErrorMessage(err);
      console.error(`[/ws/transcribe] connect failed (${info.code}): ${info.message}`);
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'error', message: info.message }));
        clientWs.close();
      }
      closeSession();
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Web server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Web server:', err);
  process.exit(1);
});
