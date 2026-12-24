import type {
  AudienceType,
  FlashcardItem,
  PerspectiveBlock,
  QuestionItem,
  QuizQuestion,
  TeachingSession,
  TermItem,
  TranscriptLine,
} from '../types';

export const TRANSCRIPTION_PRIMARY_MODEL = 'gemini-3.5-transcribe';
export const TRANSCRIPTION_FALLBACK_MODEL = 'gemini-helium';
export const MATERIALS_GENERATION_MODEL = 'gemini-helium';

export const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // 20 MB
export const MIN_AUDIO_BYTES = 256;
export const MAX_TRANSCRIPT_CHARS = 30000;

export const AUTHORIZATION_CONFIRMATION_TEXT =
  'I confirm this is fictional teaching content or content I am authorized to record, and it contains no real patient identifiers.';

const SUPPORTED_AUDIO_MIME_MAP: Record<string, string> = {
  'audio/webm': 'audio/webm',
  'video/webm': 'audio/webm',
  'audio/wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/vnd.wave': 'audio/wav',
  'audio/mp3': 'audio/mp3',
  'audio/mpeg': 'audio/mp3',
  'audio/mpga': 'audio/mp3',
  'audio/mp4': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'video/mp4': 'audio/mp4',
  'audio/ogg': 'audio/ogg',
  'application/ogg': 'audio/ogg',
  'audio/aac': 'audio/aac',
  'audio/x-aac': 'audio/aac',
  'audio/flac': 'audio/flac',
  'audio/x-flac': 'audio/flac',
};

const EXTENSION_MIME_MAP: Record<string, string> = {
  '.webm': 'audio/webm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mp3',
  '.m4a': 'audio/mp4',
  '.mp4': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
};

export function normalizeAudioMimeType(
  rawMime: string | undefined,
  fileName?: string
): string | null {
  const baseMime = (rawMime ?? '').split(';')[0].trim().toLowerCase();
  if (baseMime && SUPPORTED_AUDIO_MIME_MAP[baseMime]) {
    return SUPPORTED_AUDIO_MIME_MAP[baseMime];
  }

  if (fileName) {
    const cleanName = fileName.trim().toLowerCase();
    const dotIndex = cleanName.lastIndexOf('.');
    if (dotIndex !== -1) {
      const ext = cleanName.slice(dotIndex);
      if (EXTENSION_MIME_MAP[ext]) {
        return EXTENSION_MIME_MAP[ext];
      }
    }
  }

  return null;
}

export function validateAudioPayload(params: {
  sizeBytes: number;
  mimeType?: string;
  fileName?: string;
}):
  | { ok: true; mimeType: string }
  | { ok: false; code: string; error: string } {
  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes < MIN_AUDIO_BYTES) {
    return {
      ok: false,
      code: 'EMPTY_AUDIO',
      error:
        'The audio recording or file appears empty. Please record at least a short spoken explanation or upload a valid audio file.',
    };
  }

  if (params.sizeBytes > MAX_AUDIO_BYTES) {
    return {
      ok: false,
      code: 'AUDIO_TOO_LARGE',
      error:
        'Audio exceeds the 20 MB limit for transcription. Please upload a shorter or compressed clip.',
    };
  }

  const normalizedMime = normalizeAudioMimeType(params.mimeType, params.fileName);
  if (!normalizedMime) {
    return {
      ok: false,
      code: 'UNSUPPORTED_AUDIO',
      error:
        'Unsupported audio format. Please record with your microphone or upload MP3, WAV, M4A, WebM, OGG, AAC, or FLAC audio.',
    };
  }

  return { ok: true, mimeType: normalizedMime };
}

export const TRANSCRIPTION_PROMPT_TEXT = [
  'Transcribe this medical/engineering clinical teaching audio accurately and verbatim.',
  'Rules:',
  '- Write only what is actually spoken in the recording.',
  '- Never invent facts, clinical findings, speaker statements, or missing words.',
  '- Mark unclear or inaudible speech clearly as [inaudible].',
  '- Preserve medical and engineering terms accurately when spoken clearly.',
  '- If multiple speakers are audible, separate turns cleanly on new lines (e.g., "Speaker 1: ..." or "Educator: ...").',
  '- If no intelligible speech is present in the audio, output exactly: [NO_SPEECH_DETECTED]',
].join('\n');

export function cleanTranscriptionOutput(rawText: string | undefined): {
  transcriptText: string;
  noSpeechDetected: boolean;
  hasInaudible: boolean;
} {
  const cleaned = (rawText ?? '').trim();
  if (!cleaned || cleaned === '[NO_SPEECH_DETECTED]') {
    return {
      transcriptText: '',
      noSpeechDetected: true,
      hasInaudible: false,
    };
  }

  const stripped = cleaned.replace(/\[NO_SPEECH_DETECTED\]/g, '').trim();
  if (!stripped) {
    return {
      transcriptText: '',
      noSpeechDetected: true,
      hasInaudible: false,
    };
  }

  return {
    transcriptText: stripped,
    noSpeechDetected: false,
    hasInaudible: /\[inaudible\]|\[unclear\]/i.test(stripped),
  };
}

export const MATERIALS_SYSTEM_INSTRUCTION = `You are WardLearn's clinical teaching material organizer.
Your job is to transform a verified speech transcript from an educational teaching session into structured learning materials for medical and engineering students.

Strict grounding rules:
1. Base EVERY section strictly on the provided transcript (and session topic/department context only as framing).
2. NEVER invent clinical findings, patient details, quotations, statistics, or discussion points not supported by the transcript.
3. If parts of the transcript are marked [inaudible], fragmented, or uncertain, do NOT fill in guessed facts—record those gaps in "uncertainNotes" so the reviewing doctor can clarify them.
4. For "questions": extract only questions actually asked or explicitly posed in the transcript. If none were asked, return [].
5. For "engineeringPerspective": explain relevant biomedical engineering, materials science, device design, mechanics, fluid/airflow, control, or technical principles ONLY when genuinely connected to concepts actually discussed in the transcript. Do not force unrelated engineering claims; if no technical or device aspect was discussed, state clearly in the summary that the discussion focused on clinical concepts without specific device/engineering coverage.
6. Keep all explanations clear, educational, and free of patient-specific diagnosis or treatment prescriptions.
7. Return strictly valid JSON matching the requested schema.`;

export const TEACHING_MATERIALS_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Concise educational title derived from the topic or transcript.',
    },
    summary: {
      type: 'string',
      description: 'Clear 2-4 sentence summary strictly grounded in the transcript.',
    },
    transcriptLines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          speaker: { type: 'string' },
          timestamp: { type: 'string' },
          text: { type: 'string' },
        },
        required: ['speaker', 'timestamp', 'text'],
      },
      description: 'Ordered transcript segments reflecting what was actually spoken.',
    },
    teachingPoints: {
      type: 'array',
      items: { type: 'string' },
      description: 'Key educational takeaways directly supported by the transcript.',
    },
    terminology: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          definition: { type: 'string' },
          context: { type: 'string' },
          lens: {
            type: 'string',
            enum: ['common', 'medical', 'engineering'],
          },
        },
        required: ['term', 'definition', 'context', 'lens'],
      },
    },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          answer: { type: 'string' },
          askedBy: {
            type: 'string',
            enum: ['Medical Student', 'Engineering Student', 'Educator Prompt'],
          },
        },
        required: ['question', 'answer', 'askedBy'],
      },
    },
    commonFoundation: {
      type: 'object',
      properties: {
        overview: { type: 'string' },
        keyConcepts: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['overview', 'keyConcepts'],
    },
    medicalPerspective: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        principles: {
          type: 'array',
          items: { type: 'string' },
        },
        aiNote: { type: 'string' },
      },
      required: ['title', 'summary', 'principles', 'aiNote'],
    },
    engineeringPerspective: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        principles: {
          type: 'array',
          items: { type: 'string' },
        },
        aiNote: { type: 'string' },
      },
      required: ['title', 'summary', 'principles', 'aiNote'],
    },
    flashcards: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          front: { type: 'string' },
          back: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Foundational', 'Clinical', 'Engineering'],
          },
        },
        required: ['front', 'back', 'category'],
      },
    },
    quiz: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: {
            type: 'array',
            items: { type: 'string' },
          },
          correctIndex: { type: 'integer' },
          explanation: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Foundational', 'Clinical', 'Engineering'],
          },
        },
        required: ['question', 'options', 'correctIndex', 'explanation', 'category'],
      },
    },
    uncertainNotes: {
      type: 'array',
      items: { type: 'string' },
      description: 'Any uncertain, unclear, or [inaudible] parts of the transcript needing doctor check.',
    },
  },
  required: [
    'title',
    'summary',
    'transcriptLines',
    'teachingPoints',
    'terminology',
    'questions',
    'commonFoundation',
    'medicalPerspective',
    'engineeringPerspective',
    'flashcards',
    'quiz',
    'uncertainNotes',
  ],
};

export interface GeneratedMaterialsPayload {
  title: string;
  summary: string;
  transcriptLines: Array<{ speaker: string; timestamp: string; text: string }>;
  teachingPoints: string[];
  terminology: Array<{
    term: string;
    definition: string;
    context: string;
    lens: 'common' | 'medical' | 'engineering';
  }>;
  questions: Array<{
    question: string;
    answer: string;
    askedBy: 'Medical Student' | 'Engineering Student' | 'Educator Prompt';
  }>;
  commonFoundation: {
    overview: string;
    keyConcepts: string[];
  };
  medicalPerspective: {
    title: string;
    summary: string;
    principles: string[];
    aiNote: string;
  };
  engineeringPerspective: {
    title: string;
    summary: string;
    principles: string[];
    aiNote: string;
  };
  flashcards: Array<{
    front: string;
    back: string;
    category: 'Foundational' | 'Clinical' | 'Engineering';
  }>;
  quiz: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    category: 'Foundational' | 'Clinical' | 'Engineering';
  }>;
  uncertainNotes: string[];
}

export function buildMaterialsPromptInput(params: {
  transcriptText: string;
  topic?: string;
  department: string;
  audience: AudienceType;
  durationSeconds: number;
  markers?: string[];
}): string {
  const markerNote =
    params.markers && params.markers.length > 0
      ? `Key moment timestamps flagged during recording: ${params.markers.join(', ')}`
      : 'No manual timestamps flagged.';

  return [
    `SESSION METADATA:`,
    `- Provided topic: ${params.topic?.trim() || 'Not specified (derive concisely from transcript)'}`,
    `- Department: ${params.department}`,
    `- Target audience: ${params.audience}`,
    `- Audio duration: ${Math.max(1, Math.round(params.durationSeconds))} seconds`,
    `- ${markerNote}`,
    ``,
    `--- VERBATIM AUDIO TRANSCRIPT ---`,
    params.transcriptText.trim().slice(0, MAX_TRANSCRIPT_CHARS),
    `--- END TRANSCRIPT ---`,
    ``,
    `Generate the structured WardLearn teaching materials strictly from this transcript as a JSON object.`,
  ].join('\n');
}

function sanitizeStringArray(arr: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(arr)) return fallback;
  const clean = arr
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
  return clean.length > 0 ? clean : fallback;
}

export function parseGeneratedMaterials(
  rawText: string,
  fallbackMeta: { topic?: string; department: string; transcriptText: string }
): GeneratedMaterialsPayload {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Gemini returned an empty teaching materials response.');
  }

  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(unfenced) as Partial<GeneratedMaterialsPayload>;

  const summary =
    typeof parsed.summary === 'string' && parsed.summary.trim()
      ? parsed.summary.trim()
      : '';
  if (!summary) {
    throw new Error('Generated teaching materials did not include a session summary.');
  }

  const title =
    fallbackMeta.topic?.trim() ||
    (typeof parsed.title === 'string' && parsed.title.trim()) ||
    `${fallbackMeta.department} Teaching Session`;

  const rawLines = Array.isArray(parsed.transcriptLines) ? parsed.transcriptLines : [];
  const transcriptLines = rawLines
    .filter(
      (line): line is { speaker: string; timestamp: string; text: string } =>
        Boolean(line && typeof line.text === 'string' && line.text.trim())
    )
    .map((line, index) => ({
      speaker:
        typeof line.speaker === 'string' && line.speaker.trim()
          ? line.speaker.trim()
          : 'Educator',
      timestamp:
        typeof line.timestamp === 'string' && line.timestamp.trim()
          ? line.timestamp.trim()
          : `00:${String(index * 15).padStart(2, '0')}`,
      text: line.text.trim(),
    }));

  if (transcriptLines.length === 0) {
    transcriptLines.push({
      speaker: 'Educator',
      timestamp: '00:00',
      text: fallbackMeta.transcriptText.trim(),
    });
  }

  const teachingPoints = sanitizeStringArray(parsed.teachingPoints, [summary]);

  const terminology = Array.isArray(parsed.terminology)
    ? parsed.terminology
        .filter(
          (t): t is GeneratedMaterialsPayload['terminology'][number] =>
            Boolean(t && typeof t.term === 'string' && t.term.trim() && typeof t.definition === 'string' && t.definition.trim())
        )
        .map((t) => ({
          term: t.term.trim(),
          definition: t.definition.trim(),
          context:
            typeof t.context === 'string' && t.context.trim()
              ? t.context.trim()
              : 'Referenced in the transcribed teaching session.',
          lens:
            t.lens === 'medical' || t.lens === 'engineering' || t.lens === 'common'
              ? t.lens
              : 'common',
        }))
    : [];

  const questions = Array.isArray(parsed.questions)
    ? parsed.questions
        .filter(
          (q): q is GeneratedMaterialsPayload['questions'][number] =>
            Boolean(q && typeof q.question === 'string' && q.question.trim() && typeof q.answer === 'string' && q.answer.trim())
        )
        .map((q) => ({
          question: q.question.trim(),
          answer: q.answer.trim(),
          askedBy:
            q.askedBy === 'Medical Student' ||
            q.askedBy === 'Engineering Student' ||
            q.askedBy === 'Educator Prompt'
              ? q.askedBy
              : 'Educator Prompt',
        }))
    : [];

  const commonOverview =
    typeof parsed.commonFoundation?.overview === 'string' &&
    parsed.commonFoundation.overview.trim()
      ? parsed.commonFoundation.overview.trim()
      : summary;
  const commonConcepts = sanitizeStringArray(
    parsed.commonFoundation?.keyConcepts,
    teachingPoints.slice(0, 3)
  );

  const medSummary =
    typeof parsed.medicalPerspective?.summary === 'string' &&
    parsed.medicalPerspective.summary.trim()
      ? parsed.medicalPerspective.summary.trim()
      : `Clinical concepts discussed in ${title}.`;
  const medPrinciples = sanitizeStringArray(
    parsed.medicalPerspective?.principles,
    teachingPoints.slice(0, 2)
  );

  const engSummary =
    typeof parsed.engineeringPerspective?.summary === 'string' &&
    parsed.engineeringPerspective.summary.trim()
      ? parsed.engineeringPerspective.summary.trim()
      : `Engineering and technical context related to ${title}.`;
  const engPrinciples = sanitizeStringArray(
    parsed.engineeringPerspective?.principles,
    ['Verify technical mechanisms directly discussed during educator review.']
  );

  const flashcards = Array.isArray(parsed.flashcards)
    ? parsed.flashcards
        .filter(
          (f): f is GeneratedMaterialsPayload['flashcards'][number] =>
            Boolean(f && typeof f.front === 'string' && f.front.trim() && typeof f.back === 'string' && f.back.trim())
        )
        .map((f) => ({
          front: f.front.trim(),
          back: f.back.trim(),
          category:
            f.category === 'Clinical' || f.category === 'Engineering' || f.category === 'Foundational'
              ? f.category
              : 'Foundational',
        }))
    : [];

  if (flashcards.length === 0 && teachingPoints[0]) {
    flashcards.push({
      front: `What is a core takeaway from "${title}"?`,
      back: teachingPoints[0],
      category: 'Foundational',
    });
  }

  const quiz = Array.isArray(parsed.quiz)
    ? parsed.quiz
        .filter(
          (q): q is GeneratedMaterialsPayload['quiz'][number] =>
            Boolean(
              q &&
                typeof q.question === 'string' &&
                q.question.trim() &&
                Array.isArray(q.options) &&
                q.options.filter((o) => typeof o === 'string' && o.trim()).length >= 2
            )
        )
        .map((q) => {
          const cleanOptions = q.options
            .filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
            .map((o) => o.trim())
            .slice(0, 4);
          const safeIndex =
            typeof q.correctIndex === 'number' &&
            Number.isInteger(q.correctIndex) &&
            q.correctIndex >= 0 &&
            q.correctIndex < cleanOptions.length
              ? q.correctIndex
              : 0;
          return {
            question: q.question.trim(),
            options: cleanOptions,
            correctIndex: safeIndex,
            explanation:
              typeof q.explanation === 'string' && q.explanation.trim()
                ? q.explanation.trim()
                : 'Derived from the doctor-reviewed session transcript.',
            category:
              q.category === 'Clinical' ||
              q.category === 'Engineering' ||
              q.category === 'Foundational'
                ? q.category
                : 'Foundational',
          };
        })
    : [];

  const uncertainNotes = sanitizeStringArray(parsed.uncertainNotes, []);

  return {
    title,
    summary,
    transcriptLines,
    teachingPoints,
    terminology,
    questions,
    commonFoundation: {
      overview: commonOverview,
      keyConcepts: commonConcepts,
    },
    medicalPerspective: {
      title:
        typeof parsed.medicalPerspective?.title === 'string' &&
        parsed.medicalPerspective.title.trim()
          ? parsed.medicalPerspective.title.trim()
          : 'Clinical Concepts & Reasoning',
      summary: medSummary,
      principles: medPrinciples,
      aiNote:
        typeof parsed.medicalPerspective?.aiNote === 'string' &&
        parsed.medicalPerspective.aiNote.trim()
          ? parsed.medicalPerspective.aiNote.trim()
          : 'Educational context generated from the approved teaching transcript.',
    },
    engineeringPerspective: {
      title:
        typeof parsed.engineeringPerspective?.title === 'string' &&
        parsed.engineeringPerspective.title.trim()
          ? parsed.engineeringPerspective.title.trim()
          : 'Biomedical & Technical Principles',
      summary: engSummary,
      principles: engPrinciples,
      aiNote:
        typeof parsed.engineeringPerspective?.aiNote === 'string' &&
        parsed.engineeringPerspective.aiNote.trim()
          ? parsed.engineeringPerspective.aiNote.trim()
          : 'Engineering interpretation derived only from technical mechanisms mentioned in the transcript.',
    },
    flashcards,
    quiz,
    uncertainNotes,
  };
}

export function buildTranscribedDraftSession(params: {
  materials: GeneratedMaterialsPayload;
  department: string;
  audience: AudienceType;
  durationSeconds: number;
  sourceType: 'microphone' | 'upload';
  transcriptionModel: string;
}): TeachingSession {
  const id = `session-draft-${Date.now()}`;
  const m = params.materials;

  const transcript: TranscriptLine[] = m.transcriptLines.map((line, idx) => ({
    id: `${id}-t${idx + 1}`,
    speaker: line.speaker,
    timestamp: line.timestamp,
    text: line.text,
  }));

  const terminology: TermItem[] = m.terminology.map((term, idx) => ({
    id: `${id}-term${idx + 1}`,
    term: term.term,
    definition: term.definition,
    context: term.context,
    lens: term.lens,
  }));

  const questions: QuestionItem[] = m.questions.map((q, idx) => ({
    id: `${id}-q${idx + 1}`,
    question: q.question,
    answer: q.answer,
    askedBy: q.askedBy,
  }));

  const flashcards: FlashcardItem[] = m.flashcards.map((f, idx) => ({
    id: `${id}-fc${idx + 1}`,
    front: f.front,
    back: f.back,
    category: f.category,
  }));

  const quiz: QuizQuestion[] = m.quiz.map((q, idx) => ({
    id: `${id}-qz${idx + 1}`,
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    category: q.category,
  }));

  const medicalPerspective: PerspectiveBlock = {
    title: m.medicalPerspective.title,
    focusLabel: 'Medical Lens',
    summary: m.medicalPerspective.summary,
    principles: m.medicalPerspective.principles,
    aiNote: m.medicalPerspective.aiNote,
  };

  const engineeringPerspective: PerspectiveBlock = {
    title: m.engineeringPerspective.title,
    focusLabel: 'Engineering Lens',
    summary: m.engineeringPerspective.summary,
    principles: m.engineeringPerspective.principles,
    aiNote: m.engineeringPerspective.aiNote,
  };

  return {
    id,
    title: m.title,
    department: params.department,
    audience: params.audience,
    educatorName: 'Dr. Maya Patel',
    educatorRole: 'Consultant Educator',
    dateLabel: 'Today · Transcribed Draft',
    durationSeconds: Math.max(1, Math.round(params.durationSeconds)),
    status: 'awaiting_review',
    learnersReached: 0,
    summary: m.summary,
    transcript,
    teachingPoints: m.teachingPoints,
    terminology,
    questions,
    removedSections: [],
    commonFoundation: m.commonFoundation,
    medicalPerspective,
    engineeringPerspective,
    flashcards,
    quiz,
    audioSourceType: params.sourceType,
    uncertainNotes: m.uncertainNotes,
    transcriptionModel: params.transcriptionModel,
  };
}

export function isModelUnavailableError(err: unknown): boolean {
  const message =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const lower = message.toLowerCase();
  const statusHint =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  return (
    statusHint === 404 ||
    lower.includes('not_found') ||
    lower.includes('not found') ||
    lower.includes('unsupported model') ||
    lower.includes('does not exist')
  );
}
