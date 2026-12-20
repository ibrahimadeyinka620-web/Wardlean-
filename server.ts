import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  ASSISTANT_RESPONSE_SCHEMA,
  buildAssistantPromptInput,
  GEMINI_MODEL,
  mapGeminiError,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_LENGTH,
  parseAssistantResponse,
  WARDLEARN_ASSISTANT_SYSTEM_INSTRUCTION,
  type AssistantHistoryTurn,
  type SessionContextPayload,
} from './src/utils/assistantPrompt';
import type { PerspectiveMode } from './src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isValidPerspective(value: unknown): value is PerspectiveMode {
  return value === 'common' || value === 'medical' || value === 'engineering';
}

function sanitizeHistory(raw: unknown): AssistantHistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is AssistantHistoryTurn =>
        typeof item === 'object' &&
        item !== null &&
        ((item as AssistantHistoryTurn).role === 'user' ||
          (item as AssistantHistoryTurn).role === 'assistant') &&
        typeof (item as AssistantHistoryTurn).text === 'string' &&
        (item as AssistantHistoryTurn).text.trim().length > 0
    )
    .slice(-MAX_HISTORY_MESSAGES)
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, 1200),
    }));
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  inputPrompt: string
): Promise<string> {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: inputPrompt,
        system_instruction: WARDLEARN_ASSISTANT_SYSTEM_INSTRUCTION,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ASSISTANT_RESPONSE_SCHEMA,
        },
      });

      const output = interaction.output_text;
      if (!output || output.trim().length === 0) {
        throw new Error('Empty response received from Gemini.');
      }
      return output;
    } catch (err) {
      lastError = err;
      const mapped = mapGeminiError(err);
      // Do not retry non-transient auth, invalid model, or quota/rate-limit errors
      if (!mapped.retryable || mapped.code === 'RATE_LIMITED' || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }

  throw lastError;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      model: GEMINI_MODEL,
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/assistant', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'Gemini is not configured on the server. Please verify GEMINI_API_KEY in the Settings > Secrets panel.',
        retryable: false,
      });
      return;
    }

    const body = req.body as {
      question?: unknown;
      perspective?: unknown;
      session?: unknown;
      history?: unknown;
    };

    const question =
      typeof body?.question === 'string' ? body.question.trim() : '';
    if (!question) {
      res.status(400).json({
        code: 'EMPTY_QUESTION',
        error: 'Please enter a question about this teaching session.',
        retryable: false,
      });
      return;
    }

    if (question.length > MAX_QUESTION_LENGTH) {
      res.status(400).json({
        code: 'QUESTION_TOO_LONG',
        error: `Please keep your question under ${MAX_QUESTION_LENGTH} characters.`,
        retryable: false,
      });
      return;
    }

    if (!body?.session || typeof body.session !== 'object') {
      res.status(400).json({
        code: 'MISSING_SESSION',
        error: 'Approved teaching session context is required to answer.',
        retryable: false,
      });
      return;
    }

    const session = body.session as SessionContextPayload;
    if (typeof session.title !== 'string' || !session.title.trim()) {
      res.status(400).json({
        code: 'INVALID_SESSION',
        error: 'Session title is missing from the request.',
        retryable: false,
      });
      return;
    }

    const perspective: PerspectiveMode = isValidPerspective(body.perspective)
      ? body.perspective
      : 'common';
    const history = sanitizeHistory(body.history);

    try {
      const promptInput = buildAssistantPromptInput(
        session,
        perspective,
        question,
        history
      );
      const rawText = await callGeminiWithRetry(ai, promptInput);
      const parsed = parseAssistantResponse(rawText);

      res.json({
        ...parsed,
        perspective,
        model: GEMINI_MODEL,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({
        code: mapped.code,
        error: mapped.error,
        retryable: mapped.retryable,
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `WardLearn server listening on http://localhost:${PORT} (model: ${GEMINI_MODEL})`
    );
  });
}

createServer().catch((err) => {
  console.error('Failed to start WardLearn server:', err);
  process.exit(1);
});
