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
import type { AudienceType, PerspectiveMode } from './src/types';
import {
  buildMaterialsPromptInput,
  cleanTranscriptionOutput,
  isModelUnavailableError,
  MATERIALS_GENERATION_MODEL,
  MATERIALS_SYSTEM_INSTRUCTION,
  MAX_TRANSCRIPT_CHARS,
  parseGeneratedMaterials,
  TEACHING_MATERIALS_SCHEMA,
  TRANSCRIPTION_FALLBACK_MODEL,
  TRANSCRIPTION_PRIMARY_MODEL,
  TRANSCRIPTION_PROMPT_TEXT,
  validateAudioPayload,
} from './src/utils/transcription';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || '';

// Shared Gemini client for text & structured generation
const sharedAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// Dedicated v1beta client for gemini-3.5-transcribe (SDK 3.0+ defaults to v1)
const audioAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function getGeminiClient(): GoogleGenAI | null {
  return sharedAi;
}

function getAudioGeminiClient(): GoogleGenAI | null {
  return audioAi;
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

async function transcribeAudioWithGemini(
  audioBase64: string,
  mimeType: string
): Promise<{ rawText: string; modelUsed: string }> {
  const audioClient = getAudioGeminiClient();
  const standardClient = getGeminiClient();
  if (!audioClient || !standardClient) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  try {
    const interaction = await audioClient.interactions.create({
      model: TRANSCRIPTION_PRIMARY_MODEL,
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: TRANSCRIPTION_PROMPT_TEXT,
        },
      ],
      store: false,
    });
    const text = interaction.output_text ?? '';
    return { rawText: text, modelUsed: TRANSCRIPTION_PRIMARY_MODEL };
  } catch (primaryErr) {
    if (!isModelUnavailableError(primaryErr)) {
      throw primaryErr;
    }

    // Fallback to a supported audio-capable Gemini model if gemini-3.5-transcribe is unavailable
    const fallbackInteraction = await standardClient.interactions.create({
      model: TRANSCRIPTION_FALLBACK_MODEL,
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: TRANSCRIPTION_PROMPT_TEXT,
        },
      ],
      store: false,
    });
    const fallbackText = fallbackInteraction.output_text ?? '';
    return { rawText: fallbackText, modelUsed: TRANSCRIPTION_FALLBACK_MODEL };
  }
}

async function generateTeachingMaterialsWithGemini(
  ai: GoogleGenAI,
  promptInput: string
): Promise<string> {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: MATERIALS_GENERATION_MODEL,
        input: promptInput,
        system_instruction: MATERIALS_SYSTEM_INSTRUCTION,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: TEACHING_MATERIALS_SCHEMA,
        },
      });

      const output = interaction.output_text;
      if (!output || output.trim().length === 0) {
        throw new Error('Empty response received from Gemini while generating materials.');
      }
      return output;
    } catch (err) {
      lastError = err;
      const mapped = mapGeminiError(err);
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

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      model: GEMINI_MODEL,
      transcriptionModel: TRANSCRIPTION_PRIMARY_MODEL,
      configured: Boolean(GEMINI_API_KEY),
    });
  });

  app.post(
    '/api/audio/transcribe',
    express.json({ limit: '30mb' }),
    async (req, res) => {
      if (!getAudioGeminiClient()) {
        res.status(503).json({
          code: 'MISSING_API_KEY',
          error:
            'Gemini is not configured on the server. Please verify GEMINI_API_KEY in the Settings > Secrets panel.',
          retryable: false,
        });
        return;
      }

      const body = req.body as {
        audioBase64?: unknown;
        mimeType?: unknown;
        fileName?: unknown;
      };

      const rawBase64 =
        typeof body?.audioBase64 === 'string'
          ? body.audioBase64.replace(/^data:[^;]+;base64,/, '').trim()
          : '';
      const rawMime = typeof body?.mimeType === 'string' ? body.mimeType : '';
      const fileName = typeof body?.fileName === 'string' ? body.fileName : undefined;

      if (!rawBase64) {
        res.status(400).json({
          code: 'EMPTY_AUDIO',
          error: 'No audio data was received. Please record or upload a valid audio clip.',
          retryable: false,
        });
        return;
      }

      let audioBuffer: Buffer;
      try {
        audioBuffer = Buffer.from(rawBase64, 'base64');
      } catch {
        res.status(400).json({
          code: 'INVALID_AUDIO',
          error: 'The uploaded audio could not be decoded.',
          retryable: false,
        });
        return;
      }

      const validation = validateAudioPayload({
        sizeBytes: audioBuffer.byteLength,
        mimeType: rawMime,
        fileName,
      });

      if (!validation.ok) {
        res.status(validation.code === 'AUDIO_TOO_LARGE' ? 413 : 400).json({
          code: validation.code,
          error: validation.error,
          retryable: false,
        });
        return;
      }

      try {
        const { rawText, modelUsed } = await transcribeAudioWithGemini(
          rawBase64,
          validation.mimeType
        );
        const cleaned = cleanTranscriptionOutput(rawText);

        if (cleaned.noSpeechDetected) {
          res.status(422).json({
            code: 'EMPTY_TRANSCRIPT',
            error:
              'No intelligible spoken teaching content was detected in this audio. Please record clearly or upload another audio file.',
            retryable: false,
          });
          return;
        }

        res.json({
          transcriptText: cleaned.transcriptText,
          hasInaudible: cleaned.hasInaudible,
          modelUsed,
          mimeType: validation.mimeType,
        });
      } catch (err) {
        const mapped = mapGeminiError(err);
        res.status(mapped.status).json({
          code: mapped.code,
          error: mapped.error,
          retryable: mapped.retryable,
        });
      }
    }
  );

  app.post(
    '/api/audio/generate-materials',
    express.json({ limit: '512kb' }),
    async (req, res) => {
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
        transcriptText?: unknown;
        topic?: unknown;
        department?: unknown;
        audience?: unknown;
        durationSeconds?: unknown;
        markers?: unknown;
      };

      const transcriptText =
        typeof body?.transcriptText === 'string'
          ? body.transcriptText.trim()
          : '';
      if (!transcriptText) {
        res.status(400).json({
          code: 'EMPTY_TRANSCRIPT',
          error: 'A transcript is required before generating teaching materials.',
          retryable: false,
        });
        return;
      }

      const topic = typeof body?.topic === 'string' ? body.topic.trim() : '';
      const department =
        typeof body?.department === 'string' && body.department.trim()
          ? body.department.trim()
          : 'Orthopaedics';
      const audience: AudienceType =
        body?.audience === 'Medical Students' ||
        body?.audience === 'Engineering Students' ||
        body?.audience === 'Medical & Engineering'
          ? body.audience
          : 'Medical & Engineering';
      const durationSeconds =
        typeof body?.durationSeconds === 'number' &&
        Number.isFinite(body.durationSeconds)
          ? Math.max(1, Math.round(body.durationSeconds))
          : 60;
      const markers = Array.isArray(body?.markers)
        ? body.markers.filter((m): m is string => typeof m === 'string').slice(0, 20)
        : [];

      try {
        const promptInput = buildMaterialsPromptInput({
          transcriptText: transcriptText.slice(0, MAX_TRANSCRIPT_CHARS),
          topic,
          department,
          audience,
          durationSeconds,
          markers,
        });
        const rawJson = await generateTeachingMaterialsWithGemini(ai, promptInput);
        const materials = parseGeneratedMaterials(rawJson, {
          topic,
          department,
          transcriptText,
        });

        res.json({
          materials,
          modelUsed: MATERIALS_GENERATION_MODEL,
        });
      } catch (err) {
        const mapped = mapGeminiError(err);
        res.status(mapped.status).json({
          code: mapped.code,
          error: mapped.error,
          retryable: mapped.retryable,
        });
      }
    }
  );

  app.use(express.json({ limit: '256kb' }));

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
