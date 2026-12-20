import type { PerspectiveMode, ReviewSectionKey, TeachingSession } from '../types';

export const GEMINI_MODEL = 'gemini-helium';

export const MAX_QUESTION_LENGTH = 800;
export const MAX_HISTORY_MESSAGES = 10;

export const WARDLEARN_ASSISTANT_SYSTEM_INSTRUCTION = `You are WardLearn's educational assistant.
Your purpose is to help medical and engineering students understand doctor-approved teaching material.
Explain concepts clearly, progressively, and in plain language.
Use the doctor-approved session material as your primary source.
Never claim that an explanation was explicitly discussed in the teaching session unless the approved material supports that claim.
If a student asks something not covered in the session:
- Clearly say that the topic was not covered in the approved session.
- You may provide a general educational explanation if appropriate.
- Label that explanation as 'Additional AI Explanation'.
- Distinguish verified session content from additional explanation.
Never invent quotations from the doctor, clinical findings, medical facts, or references.
Do not provide patient-specific diagnoses, prescriptions, treatment decisions, or emergency medical advice.
If information is uncertain, state the uncertainty.
Adapt your explanations to the selected learning perspective.
Do not pretend to be a doctor or claim that your response has been medically reviewed.
Your objective is understanding, not merely producing summaries.

Output formatting rules (JSON):
Return a single JSON object with these fields:
- "coveredInSession": boolean (true if the approved session material directly supports answering the core question; false if the topic is not covered or only loosely tangential).
- "sessionGroundedAnswer": string (clear, plain-language explanation strictly anchored to the doctor-approved session material, formatted in short readable paragraphs separated by blank lines. If not covered in the approved session, explicitly state that this topic was not covered in the approved session. Never put unverified external facts inside sessionGroundedAnswer).
- "additionalExplanation": string or null (only when helpful—for example, when expanding on a concept not fully covered in the approved session, or providing a relevant foundational/engineering bridge beyond the transcript. Always write it as educational background distinct from verified session content, do NOT prefix it with "Additional AI Explanation:" since the UI renders that label, and never fabricate doctor quotes or patient-specific advice. Set to null if nothing extra is needed).
- "groundedSources": array of short strings listing only the approved sections actually used (choose from: "Approved Summary", "Common Foundation", "Approved Teaching Notes", "Key Teaching Points", "Approved Terminology", "Questions Discussed", "Medical Perspective", "Engineering Perspective"). Return [] if none apply.`;

export const PERSPECTIVE_GUIDANCE: Record<PerspectiveMode, string> = {
  common:
    'Selected learning perspective: Common Foundation. Explain the concept in simple, accessible language. Assume the student may be unfamiliar with medical or engineering jargon, and unpack terms clearly before connecting ideas.',
  medical:
    'Selected learning perspective: Medical Perspective. Explain relevant medical concepts, physiology, anatomy, and terminology at an educational level for medical students. Do not provide patient-specific diagnosis, prescriptions, or treatment advice.',
  engineering:
    'Selected learning perspective: Engineering Perspective. Relate concepts to engineering principles ONLY when genuinely relevant to the session (such as materials science, biomaterials, medical device design, mechanical properties, corrosion, biocompatibility, fluid/airflow dynamics, control systems, or fatigue resistance). Do not force unrelated engineering claims.',
};

export const ASSISTANT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    coveredInSession: {
      type: 'boolean',
      description:
        'True if the doctor-approved session content directly supports answering the student question.',
    },
    sessionGroundedAnswer: {
      type: 'string',
      description:
        'Explanation strictly grounded in doctor-approved session content, or a clear statement that the topic was not covered in the approved session.',
    },
    additionalExplanation: {
      type: ['string', 'null'],
      description:
        'Optional general educational explanation clearly separate from doctor-approved material.',
    },
    groundedSources: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Names of approved session sections directly referenced in sessionGroundedAnswer.',
    },
  },
  required: [
    'coveredInSession',
    'sessionGroundedAnswer',
    'additionalExplanation',
    'groundedSources',
  ],
};

export interface SessionContextPayload {
  title: string;
  department: string;
  audience: string;
  educatorName: string;
  educatorRole?: string;
  summary?: string;
  commonFoundation?: {
    overview: string;
    keyConcepts: string[];
  };
  teachingPoints?: string[];
  terminology?: Array<{
    term: string;
    definition: string;
    context: string;
    lens: string;
  }>;
  transcript?: Array<{
    speaker: string;
    timestamp: string;
    text: string;
  }>;
  questions?: Array<{
    question: string;
    answer: string;
    askedBy: string;
  }>;
  medicalPerspective?: {
    title: string;
    summary: string;
    principles: string[];
  };
  engineeringPerspective?: {
    title: string;
    summary: string;
    principles: string[];
  };
}

export interface AssistantHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ParsedAssistantReply {
  coveredInSession: boolean;
  sessionGroundedAnswer: string;
  additionalExplanation: string | null;
  groundedSources: string[];
}

export function extractApprovedSessionPayload(
  session: TeachingSession
): SessionContextPayload {
  const removed = new Set<ReviewSectionKey>(session.removedSections ?? []);

  return {
    title: session.title,
    department: session.department,
    audience: session.audience,
    educatorName: session.educatorName,
    educatorRole: session.educatorRole,
    summary: removed.has('summary') ? undefined : session.summary,
    commonFoundation: session.commonFoundation,
    teachingPoints: removed.has('teachingPoints')
      ? undefined
      : session.teachingPoints,
    terminology: removed.has('terminology')
      ? undefined
      : session.terminology.map((t) => ({
          term: t.term,
          definition: t.definition,
          context: t.context,
          lens: t.lens,
        })),
    transcript: removed.has('transcript')
      ? undefined
      : session.transcript.map((line) => ({
          speaker: line.speaker,
          timestamp: line.timestamp,
          text: line.text,
        })),
    questions: removed.has('questions')
      ? undefined
      : session.questions.map((q) => ({
          question: q.question,
          answer: q.answer,
          askedBy: q.askedBy,
        })),
    medicalPerspective: {
      title: session.medicalPerspective.title,
      summary: session.medicalPerspective.summary,
      principles: session.medicalPerspective.principles,
    },
    engineeringPerspective: {
      title: session.engineeringPerspective.title,
      summary: session.engineeringPerspective.summary,
      principles: session.engineeringPerspective.principles,
    },
  };
}

export function buildGroundedSessionContext(
  session: SessionContextPayload
): string {
  const blocks: string[] = [
    `SESSION TITLE: ${session.title}`,
    `DEPARTMENT: ${session.department}`,
    `AUDIENCE: ${session.audience}`,
    `REVIEWING EDUCATOR: ${session.educatorName}${session.educatorRole ? ` (${session.educatorRole})` : ''}`,
    `DATA NOTICE: Fictional educational demo session. No real patient information.`,
  ];

  if (session.summary?.trim()) {
    blocks.push(`\n[Approved Summary]\n${session.summary.trim()}`);
  }

  if (session.commonFoundation) {
    const concepts = session.commonFoundation.keyConcepts
      .map((c, i) => `${i + 1}. ${c}`)
      .join('\n');
    blocks.push(
      `\n[Common Foundation]\n${session.commonFoundation.overview}\n${concepts}`
    );
  }

  if (session.teachingPoints && session.teachingPoints.length > 0) {
    blocks.push(
      `\n[Key Teaching Points]\n${session.teachingPoints
        .map((p, i) => `${i + 1}. ${p}`)
        .join('\n')}`
    );
  }

  if (session.terminology && session.terminology.length > 0) {
    blocks.push(
      `\n[Approved Terminology]\n${session.terminology
        .map((t) => `- ${t.term} (${t.lens}): ${t.definition} Context: ${t.context}`)
        .join('\n')}`
    );
  }

  if (session.questions && session.questions.length > 0) {
    blocks.push(
      `\n[Questions Discussed]\n${session.questions
        .map((q) => `- (${q.askedBy}) Q: ${q.question}\n  A: ${q.answer}`)
        .join('\n')}`
    );
  }

  if (session.medicalPerspective) {
    blocks.push(
      `\n[Medical Perspective — Doctor-reviewed principles]\n${session.medicalPerspective.title}: ${session.medicalPerspective.summary}\n${session.medicalPerspective.principles
        .map((p) => `- ${p}`)
        .join('\n')}`
    );
  }

  if (session.engineeringPerspective) {
    blocks.push(
      `\n[Engineering Perspective — Related engineering principles]\n${session.engineeringPerspective.title}: ${session.engineeringPerspective.summary}\n${session.engineeringPerspective.principles
        .map((p) => `- ${p}`)
        .join('\n')}`
    );
  }

  if (session.transcript && session.transcript.length > 0) {
    blocks.push(
      `\n[Approved Teaching Notes / Discussion Transcript]\n${session.transcript
        .map((line) => `[${line.timestamp}] ${line.speaker}: ${line.text}`)
        .join('\n')}`
    );
  }

  return blocks.join('\n');
}

export function buildAssistantPromptInput(
  session: SessionContextPayload,
  perspective: PerspectiveMode,
  question: string,
  history: AssistantHistoryTurn[] = []
): string {
  const safeHistory = history
    .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && h.text?.trim())
    .slice(-MAX_HISTORY_MESSAGES)
    .map((h) => `${h.role === 'user' ? 'Student' : 'Assistant'}: ${h.text.trim().slice(0, 1200)}`)
    .join('\n\n');

  const sections = [
    PERSPECTIVE_GUIDANCE[perspective] ?? PERSPECTIVE_GUIDANCE.common,
    `\n--- DOCTOR-APPROVED TEACHING SESSION ---\n${buildGroundedSessionContext(session)}\n--- END SESSION MATERIAL ---`,
  ];

  if (safeHistory) {
    sections.push(`\n--- RECENT CONVERSATION IN THIS SESSION ---\n${safeHistory}\n--- END CONVERSATION ---`);
  }

  sections.push(
    `\nCURRENT STUDENT QUESTION:\n${question.trim()}\n\nRespond strictly with the requested JSON object.`
  );

  return sections.join('\n');
}

export function parseAssistantResponse(rawText: string): ParsedAssistantReply {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('The AI assistant returned an empty response.');
  }

  // Strip optional markdown code fences if a model wraps JSON output
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(unfenced) as Partial<ParsedAssistantReply>;

  if (
    typeof parsed.sessionGroundedAnswer !== 'string' ||
    parsed.sessionGroundedAnswer.trim().length === 0
  ) {
    throw new Error('The AI assistant response did not include a grounded explanation.');
  }

  const cleanedAdditional =
    typeof parsed.additionalExplanation === 'string' &&
    parsed.additionalExplanation.trim().length > 0
      ? parsed.additionalExplanation
          .trim()
          .replace(/^additional\s+ai\s+explanation\s*[:\-—]\s*/i, '')
          .trim()
      : null;

  const sources = Array.isArray(parsed.groundedSources)
    ? parsed.groundedSources
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
        .slice(0, 8)
    : [];

  return {
    coveredInSession: Boolean(parsed.coveredInSession),
    sessionGroundedAnswer: parsed.sessionGroundedAnswer.trim(),
    additionalExplanation: cleanedAdditional && cleanedAdditional.length > 0 ? cleanedAdditional : null,
    groundedSources: sources,
  };
}

export function mapGeminiError(err: unknown): {
  status: number;
  error: string;
  code: string;
  retryable: boolean;
} {
  const message =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unknown error';
  const lower = message.toLowerCase();
  const statusHint =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (
    statusHint === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      retryable: true,
      error:
        'The AI assistant has hit its current Gemini usage limit or rate limit. Please wait a moment and try again, or check the project quota in Settings > Secrets.',
    };
  }

  if (
    statusHint === 401 ||
    statusHint === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('api key not valid') ||
    lower.includes('unauthorized')
  ) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      retryable: false,
      error:
        'The server could not authenticate with Gemini. Please check GEMINI_API_KEY in the Settings > Secrets panel.',
    };
  }

  if (statusHint === 404 || lower.includes('not_found')) {
    return {
      status: 502,
      code: 'MODEL_UNAVAILABLE',
      retryable: false,
      error:
        `The configured Gemini model (${GEMINI_MODEL}) is currently unavailable for this project.`,
    };
  }

  if (lower.includes('timeout') || lower.includes('aborted') || statusHint === 504) {
    return {
      status: 504,
      code: 'TIMEOUT',
      retryable: true,
      error: 'Gemini took too long to respond. Please try sending your question again.',
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    retryable: true,
    error:
      'Could not get an answer from Gemini right now. Please try again in a moment.',
  };
}
