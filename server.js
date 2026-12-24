// server.ts
import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

// src/utils/assistantPrompt.ts
var GEMINI_MODEL = "gemini-helium";
var MAX_QUESTION_LENGTH = 800;
var MAX_HISTORY_MESSAGES = 10;
var WARDLEARN_ASSISTANT_SYSTEM_INSTRUCTION = `You are WardLearn's educational assistant.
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
- "additionalExplanation": string or null (only when helpful\u2014for example, when expanding on a concept not fully covered in the approved session, or providing a relevant foundational/engineering bridge beyond the transcript. Always write it as educational background distinct from verified session content, do NOT prefix it with "Additional AI Explanation:" since the UI renders that label, and never fabricate doctor quotes or patient-specific advice. Set to null if nothing extra is needed).
- "groundedSources": array of short strings listing only the approved sections actually used (choose from: "Approved Summary", "Common Foundation", "Approved Teaching Notes", "Key Teaching Points", "Approved Terminology", "Questions Discussed", "Medical Perspective", "Engineering Perspective"). Return [] if none apply.`;
var PERSPECTIVE_GUIDANCE = {
  common: "Selected learning perspective: Common Foundation. Explain the concept in simple, accessible language. Assume the student may be unfamiliar with medical or engineering jargon, and unpack terms clearly before connecting ideas.",
  medical: "Selected learning perspective: Medical Perspective. Explain relevant medical concepts, physiology, anatomy, and terminology at an educational level for medical students. Do not provide patient-specific diagnosis, prescriptions, or treatment advice.",
  engineering: "Selected learning perspective: Engineering Perspective. Relate concepts to engineering principles ONLY when genuinely relevant to the session (such as materials science, biomaterials, medical device design, mechanical properties, corrosion, biocompatibility, fluid/airflow dynamics, control systems, or fatigue resistance). Do not force unrelated engineering claims."
};
var ASSISTANT_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    coveredInSession: {
      type: "boolean",
      description: "True if the doctor-approved session content directly supports answering the student question."
    },
    sessionGroundedAnswer: {
      type: "string",
      description: "Explanation strictly grounded in doctor-approved session content, or a clear statement that the topic was not covered in the approved session."
    },
    additionalExplanation: {
      type: ["string", "null"],
      description: "Optional general educational explanation clearly separate from doctor-approved material."
    },
    groundedSources: {
      type: "array",
      items: { type: "string" },
      description: "Names of approved session sections directly referenced in sessionGroundedAnswer."
    }
  },
  required: [
    "coveredInSession",
    "sessionGroundedAnswer",
    "additionalExplanation",
    "groundedSources"
  ]
};
function buildGroundedSessionContext(session) {
  const blocks = [
    `SESSION TITLE: ${session.title}`,
    `DEPARTMENT: ${session.department}`,
    `AUDIENCE: ${session.audience}`,
    `REVIEWING EDUCATOR: ${session.educatorName}${session.educatorRole ? ` (${session.educatorRole})` : ""}`,
    `DATA NOTICE: Fictional educational demo session. No real patient information.`
  ];
  if (session.summary?.trim()) {
    blocks.push(`
[Approved Summary]
${session.summary.trim()}`);
  }
  if (session.commonFoundation) {
    const concepts = session.commonFoundation.keyConcepts.map((c, i) => `${i + 1}. ${c}`).join("\n");
    blocks.push(
      `
[Common Foundation]
${session.commonFoundation.overview}
${concepts}`
    );
  }
  if (session.teachingPoints && session.teachingPoints.length > 0) {
    blocks.push(
      `
[Key Teaching Points]
${session.teachingPoints.map((p, i) => `${i + 1}. ${p}`).join("\n")}`
    );
  }
  if (session.terminology && session.terminology.length > 0) {
    blocks.push(
      `
[Approved Terminology]
${session.terminology.map((t) => `- ${t.term} (${t.lens}): ${t.definition} Context: ${t.context}`).join("\n")}`
    );
  }
  if (session.questions && session.questions.length > 0) {
    blocks.push(
      `
[Questions Discussed]
${session.questions.map((q) => `- (${q.askedBy}) Q: ${q.question}
  A: ${q.answer}`).join("\n")}`
    );
  }
  if (session.medicalPerspective) {
    blocks.push(
      `
[Medical Perspective \u2014 Doctor-reviewed principles]
${session.medicalPerspective.title}: ${session.medicalPerspective.summary}
${session.medicalPerspective.principles.map((p) => `- ${p}`).join("\n")}`
    );
  }
  if (session.engineeringPerspective) {
    blocks.push(
      `
[Engineering Perspective \u2014 Related engineering principles]
${session.engineeringPerspective.title}: ${session.engineeringPerspective.summary}
${session.engineeringPerspective.principles.map((p) => `- ${p}`).join("\n")}`
    );
  }
  if (session.transcript && session.transcript.length > 0) {
    blocks.push(
      `
[Approved Teaching Notes / Discussion Transcript]
${session.transcript.map((line) => `[${line.timestamp}] ${line.speaker}: ${line.text}`).join("\n")}`
    );
  }
  return blocks.join("\n");
}
function buildAssistantPromptInput(session, perspective, question, history = []) {
  const safeHistory = history.filter((h) => h && (h.role === "user" || h.role === "assistant") && h.text?.trim()).slice(-MAX_HISTORY_MESSAGES).map((h) => `${h.role === "user" ? "Student" : "Assistant"}: ${h.text.trim().slice(0, 1200)}`).join("\n\n");
  const sections = [
    PERSPECTIVE_GUIDANCE[perspective] ?? PERSPECTIVE_GUIDANCE.common,
    `
--- DOCTOR-APPROVED TEACHING SESSION ---
${buildGroundedSessionContext(session)}
--- END SESSION MATERIAL ---`
  ];
  if (safeHistory) {
    sections.push(`
--- RECENT CONVERSATION IN THIS SESSION ---
${safeHistory}
--- END CONVERSATION ---`);
  }
  sections.push(
    `
CURRENT STUDENT QUESTION:
${question.trim()}

Respond strictly with the requested JSON object.`
  );
  return sections.join("\n");
}
function parseAssistantResponse(rawText) {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("The AI assistant returned an empty response.");
  }
  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const parsed = JSON.parse(unfenced);
  if (typeof parsed.sessionGroundedAnswer !== "string" || parsed.sessionGroundedAnswer.trim().length === 0) {
    throw new Error("The AI assistant response did not include a grounded explanation.");
  }
  const cleanedAdditional = typeof parsed.additionalExplanation === "string" && parsed.additionalExplanation.trim().length > 0 ? parsed.additionalExplanation.trim().replace(/^additional\s+ai\s+explanation\s*[:\-—]\s*/i, "").trim() : null;
  const sources = Array.isArray(parsed.groundedSources) ? parsed.groundedSources.filter((s) => typeof s === "string" && s.trim().length > 0).map((s) => s.trim()).slice(0, 8) : [];
  return {
    coveredInSession: Boolean(parsed.coveredInSession),
    sessionGroundedAnswer: parsed.sessionGroundedAnswer.trim(),
    additionalExplanation: cleanedAdditional && cleanedAdditional.length > 0 ? cleanedAdditional : null,
    groundedSources: sources
  };
}
function mapGeminiError(err) {
  const message = err instanceof Error ? err.message : typeof err === "string" ? err : "Unknown error";
  const lower = message.toLowerCase();
  const statusHint = typeof err === "object" && err !== null && "status" in err ? Number(err.status) : void 0;
  if (statusHint === 429 || lower.includes("resource_exhausted") || lower.includes("quota") || lower.includes("rate limit")) {
    return {
      status: 429,
      code: "RATE_LIMITED",
      retryable: true,
      error: "The AI assistant has hit its current Gemini usage limit or rate limit. Please wait a moment and try again, or check the project quota in Settings > Secrets."
    };
  }
  if (statusHint === 401 || statusHint === 403 || lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("api key not valid") || lower.includes("unauthorized")) {
    return {
      status: 403,
      code: "API_KEY_ERROR",
      retryable: false,
      error: "The server could not authenticate with Gemini. Please check GEMINI_API_KEY in the Settings > Secrets panel."
    };
  }
  if (statusHint === 404 || lower.includes("not_found")) {
    return {
      status: 502,
      code: "MODEL_UNAVAILABLE",
      retryable: false,
      error: `The configured Gemini model (${GEMINI_MODEL}) is currently unavailable for this project.`
    };
  }
  if (lower.includes("timeout") || lower.includes("aborted") || statusHint === 504) {
    return {
      status: 504,
      code: "TIMEOUT",
      retryable: true,
      error: "Gemini took too long to respond. Please try sending your question again."
    };
  }
  return {
    status: 502,
    code: "UPSTREAM_ERROR",
    retryable: true,
    error: "Could not get an answer from Gemini right now. Please try again in a moment."
  };
}

// src/utils/transcription.ts
var TRANSCRIPTION_PRIMARY_MODEL = "gemini-3.5-transcribe";
var TRANSCRIPTION_FALLBACK_MODEL = "gemini-helium";
var MATERIALS_GENERATION_MODEL = "gemini-helium";
var MAX_AUDIO_BYTES = 20 * 1024 * 1024;
var MIN_AUDIO_BYTES = 256;
var MAX_TRANSCRIPT_CHARS = 3e4;
var SUPPORTED_AUDIO_MIME_MAP = {
  "audio/webm": "audio/webm",
  "video/webm": "audio/webm",
  "audio/wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/x-wav": "audio/wav",
  "audio/vnd.wave": "audio/wav",
  "audio/mp3": "audio/mp3",
  "audio/mpeg": "audio/mp3",
  "audio/mpga": "audio/mp3",
  "audio/mp4": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "audio/x-m4a": "audio/mp4",
  "video/mp4": "audio/mp4",
  "audio/ogg": "audio/ogg",
  "application/ogg": "audio/ogg",
  "audio/aac": "audio/aac",
  "audio/x-aac": "audio/aac",
  "audio/flac": "audio/flac",
  "audio/x-flac": "audio/flac"
};
var EXTENSION_MIME_MAP = {
  ".webm": "audio/webm",
  ".wav": "audio/wav",
  ".mp3": "audio/mp3",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".opus": "audio/ogg",
  ".aac": "audio/aac",
  ".flac": "audio/flac"
};
function normalizeAudioMimeType(rawMime, fileName) {
  const baseMime = (rawMime ?? "").split(";")[0].trim().toLowerCase();
  if (baseMime && SUPPORTED_AUDIO_MIME_MAP[baseMime]) {
    return SUPPORTED_AUDIO_MIME_MAP[baseMime];
  }
  if (fileName) {
    const cleanName = fileName.trim().toLowerCase();
    const dotIndex = cleanName.lastIndexOf(".");
    if (dotIndex !== -1) {
      const ext = cleanName.slice(dotIndex);
      if (EXTENSION_MIME_MAP[ext]) {
        return EXTENSION_MIME_MAP[ext];
      }
    }
  }
  return null;
}
function validateAudioPayload(params) {
  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes < MIN_AUDIO_BYTES) {
    return {
      ok: false,
      code: "EMPTY_AUDIO",
      error: "The audio recording or file appears empty. Please record at least a short spoken explanation or upload a valid audio file."
    };
  }
  if (params.sizeBytes > MAX_AUDIO_BYTES) {
    return {
      ok: false,
      code: "AUDIO_TOO_LARGE",
      error: "Audio exceeds the 20 MB limit for transcription. Please upload a shorter or compressed clip."
    };
  }
  const normalizedMime = normalizeAudioMimeType(params.mimeType, params.fileName);
  if (!normalizedMime) {
    return {
      ok: false,
      code: "UNSUPPORTED_AUDIO",
      error: "Unsupported audio format. Please record with your microphone or upload MP3, WAV, M4A, WebM, OGG, AAC, or FLAC audio."
    };
  }
  return { ok: true, mimeType: normalizedMime };
}
var TRANSCRIPTION_PROMPT_TEXT = [
  "Transcribe this medical/engineering clinical teaching audio accurately and verbatim.",
  "Rules:",
  "- Write only what is actually spoken in the recording.",
  "- Never invent facts, clinical findings, speaker statements, or missing words.",
  "- Mark unclear or inaudible speech clearly as [inaudible].",
  "- Preserve medical and engineering terms accurately when spoken clearly.",
  '- If multiple speakers are audible, separate turns cleanly on new lines (e.g., "Speaker 1: ..." or "Educator: ...").',
  "- If no intelligible speech is present in the audio, output exactly: [NO_SPEECH_DETECTED]"
].join("\n");
function cleanTranscriptionOutput(rawText) {
  const cleaned = (rawText ?? "").trim();
  if (!cleaned || cleaned === "[NO_SPEECH_DETECTED]") {
    return {
      transcriptText: "",
      noSpeechDetected: true,
      hasInaudible: false
    };
  }
  const stripped = cleaned.replace(/\[NO_SPEECH_DETECTED\]/g, "").trim();
  if (!stripped) {
    return {
      transcriptText: "",
      noSpeechDetected: true,
      hasInaudible: false
    };
  }
  return {
    transcriptText: stripped,
    noSpeechDetected: false,
    hasInaudible: /\[inaudible\]|\[unclear\]/i.test(stripped)
  };
}
var MATERIALS_SYSTEM_INSTRUCTION = `You are WardLearn's clinical teaching material organizer.
Your job is to transform a verified speech transcript from an educational teaching session into structured learning materials for medical and engineering students.

Strict grounding rules:
1. Base EVERY section strictly on the provided transcript (and session topic/department context only as framing).
2. NEVER invent clinical findings, patient details, quotations, statistics, or discussion points not supported by the transcript.
3. If parts of the transcript are marked [inaudible], fragmented, or uncertain, do NOT fill in guessed facts\u2014record those gaps in "uncertainNotes" so the reviewing doctor can clarify them.
4. For "questions": extract only questions actually asked or explicitly posed in the transcript. If none were asked, return [].
5. For "engineeringPerspective": explain relevant biomedical engineering, materials science, device design, mechanics, fluid/airflow, control, or technical principles ONLY when genuinely connected to concepts actually discussed in the transcript. Do not force unrelated engineering claims; if no technical or device aspect was discussed, state clearly in the summary that the discussion focused on clinical concepts without specific device/engineering coverage.
6. Keep all explanations clear, educational, and free of patient-specific diagnosis or treatment prescriptions.
7. Return strictly valid JSON matching the requested schema.`;
var TEACHING_MATERIALS_SCHEMA = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "Concise educational title derived from the topic or transcript."
    },
    summary: {
      type: "string",
      description: "Clear 2-4 sentence summary strictly grounded in the transcript."
    },
    transcriptLines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          speaker: { type: "string" },
          timestamp: { type: "string" },
          text: { type: "string" }
        },
        required: ["speaker", "timestamp", "text"]
      },
      description: "Ordered transcript segments reflecting what was actually spoken."
    },
    teachingPoints: {
      type: "array",
      items: { type: "string" },
      description: "Key educational takeaways directly supported by the transcript."
    },
    terminology: {
      type: "array",
      items: {
        type: "object",
        properties: {
          term: { type: "string" },
          definition: { type: "string" },
          context: { type: "string" },
          lens: {
            type: "string",
            enum: ["common", "medical", "engineering"]
          }
        },
        required: ["term", "definition", "context", "lens"]
      }
    },
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          answer: { type: "string" },
          askedBy: {
            type: "string",
            enum: ["Medical Student", "Engineering Student", "Educator Prompt"]
          }
        },
        required: ["question", "answer", "askedBy"]
      }
    },
    commonFoundation: {
      type: "object",
      properties: {
        overview: { type: "string" },
        keyConcepts: {
          type: "array",
          items: { type: "string" }
        }
      },
      required: ["overview", "keyConcepts"]
    },
    medicalPerspective: {
      type: "object",
      properties: {
        title: { type: "string" },
        summary: { type: "string" },
        principles: {
          type: "array",
          items: { type: "string" }
        },
        aiNote: { type: "string" }
      },
      required: ["title", "summary", "principles", "aiNote"]
    },
    engineeringPerspective: {
      type: "object",
      properties: {
        title: { type: "string" },
        summary: { type: "string" },
        principles: {
          type: "array",
          items: { type: "string" }
        },
        aiNote: { type: "string" }
      },
      required: ["title", "summary", "principles", "aiNote"]
    },
    flashcards: {
      type: "array",
      items: {
        type: "object",
        properties: {
          front: { type: "string" },
          back: { type: "string" },
          category: {
            type: "string",
            enum: ["Foundational", "Clinical", "Engineering"]
          }
        },
        required: ["front", "back", "category"]
      }
    },
    quiz: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          options: {
            type: "array",
            items: { type: "string" }
          },
          correctIndex: { type: "integer" },
          explanation: { type: "string" },
          category: {
            type: "string",
            enum: ["Foundational", "Clinical", "Engineering"]
          }
        },
        required: ["question", "options", "correctIndex", "explanation", "category"]
      }
    },
    uncertainNotes: {
      type: "array",
      items: { type: "string" },
      description: "Any uncertain, unclear, or [inaudible] parts of the transcript needing doctor check."
    }
  },
  required: [
    "title",
    "summary",
    "transcriptLines",
    "teachingPoints",
    "terminology",
    "questions",
    "commonFoundation",
    "medicalPerspective",
    "engineeringPerspective",
    "flashcards",
    "quiz",
    "uncertainNotes"
  ]
};
function buildMaterialsPromptInput(params) {
  const markerNote = params.markers && params.markers.length > 0 ? `Key moment timestamps flagged during recording: ${params.markers.join(", ")}` : "No manual timestamps flagged.";
  return [
    `SESSION METADATA:`,
    `- Provided topic: ${params.topic?.trim() || "Not specified (derive concisely from transcript)"}`,
    `- Department: ${params.department}`,
    `- Target audience: ${params.audience}`,
    `- Audio duration: ${Math.max(1, Math.round(params.durationSeconds))} seconds`,
    `- ${markerNote}`,
    ``,
    `--- VERBATIM AUDIO TRANSCRIPT ---`,
    params.transcriptText.trim().slice(0, MAX_TRANSCRIPT_CHARS),
    `--- END TRANSCRIPT ---`,
    ``,
    `Generate the structured WardLearn teaching materials strictly from this transcript as a JSON object.`
  ].join("\n");
}
function sanitizeStringArray(arr, fallback = []) {
  if (!Array.isArray(arr)) return fallback;
  const clean = arr.filter((item) => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
  return clean.length > 0 ? clean : fallback;
}
function parseGeneratedMaterials(rawText, fallbackMeta) {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Gemini returned an empty teaching materials response.");
  }
  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const parsed = JSON.parse(unfenced);
  const summary = typeof parsed.summary === "string" && parsed.summary.trim() ? parsed.summary.trim() : "";
  if (!summary) {
    throw new Error("Generated teaching materials did not include a session summary.");
  }
  const title = fallbackMeta.topic?.trim() || typeof parsed.title === "string" && parsed.title.trim() || `${fallbackMeta.department} Teaching Session`;
  const rawLines = Array.isArray(parsed.transcriptLines) ? parsed.transcriptLines : [];
  const transcriptLines = rawLines.filter(
    (line) => Boolean(line && typeof line.text === "string" && line.text.trim())
  ).map((line, index) => ({
    speaker: typeof line.speaker === "string" && line.speaker.trim() ? line.speaker.trim() : "Educator",
    timestamp: typeof line.timestamp === "string" && line.timestamp.trim() ? line.timestamp.trim() : `00:${String(index * 15).padStart(2, "0")}`,
    text: line.text.trim()
  }));
  if (transcriptLines.length === 0) {
    transcriptLines.push({
      speaker: "Educator",
      timestamp: "00:00",
      text: fallbackMeta.transcriptText.trim()
    });
  }
  const teachingPoints = sanitizeStringArray(parsed.teachingPoints, [summary]);
  const terminology = Array.isArray(parsed.terminology) ? parsed.terminology.filter(
    (t) => Boolean(t && typeof t.term === "string" && t.term.trim() && typeof t.definition === "string" && t.definition.trim())
  ).map((t) => ({
    term: t.term.trim(),
    definition: t.definition.trim(),
    context: typeof t.context === "string" && t.context.trim() ? t.context.trim() : "Referenced in the transcribed teaching session.",
    lens: t.lens === "medical" || t.lens === "engineering" || t.lens === "common" ? t.lens : "common"
  })) : [];
  const questions = Array.isArray(parsed.questions) ? parsed.questions.filter(
    (q) => Boolean(q && typeof q.question === "string" && q.question.trim() && typeof q.answer === "string" && q.answer.trim())
  ).map((q) => ({
    question: q.question.trim(),
    answer: q.answer.trim(),
    askedBy: q.askedBy === "Medical Student" || q.askedBy === "Engineering Student" || q.askedBy === "Educator Prompt" ? q.askedBy : "Educator Prompt"
  })) : [];
  const commonOverview = typeof parsed.commonFoundation?.overview === "string" && parsed.commonFoundation.overview.trim() ? parsed.commonFoundation.overview.trim() : summary;
  const commonConcepts = sanitizeStringArray(
    parsed.commonFoundation?.keyConcepts,
    teachingPoints.slice(0, 3)
  );
  const medSummary = typeof parsed.medicalPerspective?.summary === "string" && parsed.medicalPerspective.summary.trim() ? parsed.medicalPerspective.summary.trim() : `Clinical concepts discussed in ${title}.`;
  const medPrinciples = sanitizeStringArray(
    parsed.medicalPerspective?.principles,
    teachingPoints.slice(0, 2)
  );
  const engSummary = typeof parsed.engineeringPerspective?.summary === "string" && parsed.engineeringPerspective.summary.trim() ? parsed.engineeringPerspective.summary.trim() : `Engineering and technical context related to ${title}.`;
  const engPrinciples = sanitizeStringArray(
    parsed.engineeringPerspective?.principles,
    ["Verify technical mechanisms directly discussed during educator review."]
  );
  const flashcards = Array.isArray(parsed.flashcards) ? parsed.flashcards.filter(
    (f) => Boolean(f && typeof f.front === "string" && f.front.trim() && typeof f.back === "string" && f.back.trim())
  ).map((f) => ({
    front: f.front.trim(),
    back: f.back.trim(),
    category: f.category === "Clinical" || f.category === "Engineering" || f.category === "Foundational" ? f.category : "Foundational"
  })) : [];
  if (flashcards.length === 0 && teachingPoints[0]) {
    flashcards.push({
      front: `What is a core takeaway from "${title}"?`,
      back: teachingPoints[0],
      category: "Foundational"
    });
  }
  const quiz = Array.isArray(parsed.quiz) ? parsed.quiz.filter(
    (q) => Boolean(
      q && typeof q.question === "string" && q.question.trim() && Array.isArray(q.options) && q.options.filter((o) => typeof o === "string" && o.trim()).length >= 2
    )
  ).map((q) => {
    const cleanOptions = q.options.filter((o) => typeof o === "string" && o.trim().length > 0).map((o) => o.trim()).slice(0, 4);
    const safeIndex = typeof q.correctIndex === "number" && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < cleanOptions.length ? q.correctIndex : 0;
    return {
      question: q.question.trim(),
      options: cleanOptions,
      correctIndex: safeIndex,
      explanation: typeof q.explanation === "string" && q.explanation.trim() ? q.explanation.trim() : "Derived from the doctor-reviewed session transcript.",
      category: q.category === "Clinical" || q.category === "Engineering" || q.category === "Foundational" ? q.category : "Foundational"
    };
  }) : [];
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
      keyConcepts: commonConcepts
    },
    medicalPerspective: {
      title: typeof parsed.medicalPerspective?.title === "string" && parsed.medicalPerspective.title.trim() ? parsed.medicalPerspective.title.trim() : "Clinical Concepts & Reasoning",
      summary: medSummary,
      principles: medPrinciples,
      aiNote: typeof parsed.medicalPerspective?.aiNote === "string" && parsed.medicalPerspective.aiNote.trim() ? parsed.medicalPerspective.aiNote.trim() : "Educational context generated from the approved teaching transcript."
    },
    engineeringPerspective: {
      title: typeof parsed.engineeringPerspective?.title === "string" && parsed.engineeringPerspective.title.trim() ? parsed.engineeringPerspective.title.trim() : "Biomedical & Technical Principles",
      summary: engSummary,
      principles: engPrinciples,
      aiNote: typeof parsed.engineeringPerspective?.aiNote === "string" && parsed.engineeringPerspective.aiNote.trim() ? parsed.engineeringPerspective.aiNote.trim() : "Engineering interpretation derived only from technical mechanisms mentioned in the transcript."
    },
    flashcards,
    quiz,
    uncertainNotes
  };
}
function isModelUnavailableError(err) {
  const message = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const lower = message.toLowerCase();
  const statusHint = typeof err === "object" && err !== null && "status" in err ? Number(err.status) : void 0;
  return statusHint === 404 || lower.includes("not_found") || lower.includes("not found") || lower.includes("unsupported model") || lower.includes("does not exist");
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT ?? 3e3);
var IS_PROD = process.env.NODE_ENV === "production";
var GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || "";
var sharedAi = GEMINI_API_KEY ? new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
}) : null;
var audioAi = GEMINI_API_KEY ? new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
}) : null;
function getGeminiClient() {
  return sharedAi;
}
function getAudioGeminiClient() {
  return audioAi;
}
function isValidPerspective(value) {
  return value === "common" || value === "medical" || value === "engineering";
}
function sanitizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item) => typeof item === "object" && item !== null && (item.role === "user" || item.role === "assistant") && typeof item.text === "string" && item.text.trim().length > 0
  ).slice(-MAX_HISTORY_MESSAGES).map((item) => ({
    role: item.role,
    text: item.text.trim().slice(0, 1200)
  }));
}
async function callGeminiWithRetry(ai, inputPrompt) {
  const maxAttempts = 2;
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: inputPrompt,
        system_instruction: WARDLEARN_ASSISTANT_SYSTEM_INSTRUCTION,
        store: false,
        generation_config: {
          thinking_level: "low"
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: ASSISTANT_RESPONSE_SCHEMA
        }
      });
      const output = interaction.output_text;
      if (!output || output.trim().length === 0) {
        throw new Error("Empty response received from Gemini.");
      }
      return output;
    } catch (err) {
      lastError = err;
      const mapped = mapGeminiError(err);
      if (!mapped.retryable || mapped.code === "RATE_LIMITED" || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw lastError;
}
async function transcribeAudioWithGemini(audioBase64, mimeType) {
  const audioClient = getAudioGeminiClient();
  const standardClient = getGeminiClient();
  if (!audioClient || !standardClient) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  try {
    const interaction = await audioClient.interactions.create({
      model: TRANSCRIPTION_PRIMARY_MODEL,
      input: [
        {
          type: "audio",
          data: audioBase64,
          mime_type: mimeType
        },
        {
          type: "text",
          text: TRANSCRIPTION_PROMPT_TEXT
        }
      ],
      store: false
    });
    const text = interaction.output_text ?? "";
    return { rawText: text, modelUsed: TRANSCRIPTION_PRIMARY_MODEL };
  } catch (primaryErr) {
    if (!isModelUnavailableError(primaryErr)) {
      throw primaryErr;
    }
    const fallbackInteraction = await standardClient.interactions.create({
      model: TRANSCRIPTION_FALLBACK_MODEL,
      input: [
        {
          type: "audio",
          data: audioBase64,
          mime_type: mimeType
        },
        {
          type: "text",
          text: TRANSCRIPTION_PROMPT_TEXT
        }
      ],
      store: false
    });
    const fallbackText = fallbackInteraction.output_text ?? "";
    return { rawText: fallbackText, modelUsed: TRANSCRIPTION_FALLBACK_MODEL };
  }
}
async function generateTeachingMaterialsWithGemini(ai, promptInput) {
  const maxAttempts = 2;
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: MATERIALS_GENERATION_MODEL,
        input: promptInput,
        system_instruction: MATERIALS_SYSTEM_INSTRUCTION,
        store: false,
        generation_config: {
          thinking_level: "low"
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: TEACHING_MATERIALS_SCHEMA
        }
      });
      const output = interaction.output_text;
      if (!output || output.trim().length === 0) {
        throw new Error("Empty response received from Gemini while generating materials.");
      }
      return output;
    } catch (err) {
      lastError = err;
      const mapped = mapGeminiError(err);
      if (!mapped.retryable || mapped.code === "RATE_LIMITED" || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw lastError;
}
async function createServer() {
  const app = express();
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      model: GEMINI_MODEL,
      transcriptionModel: TRANSCRIPTION_PRIMARY_MODEL,
      configured: Boolean(GEMINI_API_KEY)
    });
  });
  app.post(
    "/api/audio/transcribe",
    express.json({ limit: "30mb" }),
    async (req, res) => {
      if (!getAudioGeminiClient()) {
        res.status(503).json({
          code: "MISSING_API_KEY",
          error: "Gemini is not configured on the server. Please verify GEMINI_API_KEY in the Settings > Secrets panel.",
          retryable: false
        });
        return;
      }
      const body = req.body;
      const rawBase64 = typeof body?.audioBase64 === "string" ? body.audioBase64.replace(/^data:[^;]+;base64,/, "").trim() : "";
      const rawMime = typeof body?.mimeType === "string" ? body.mimeType : "";
      const fileName = typeof body?.fileName === "string" ? body.fileName : void 0;
      if (!rawBase64) {
        res.status(400).json({
          code: "EMPTY_AUDIO",
          error: "No audio data was received. Please record or upload a valid audio clip.",
          retryable: false
        });
        return;
      }
      let audioBuffer;
      try {
        audioBuffer = Buffer.from(rawBase64, "base64");
      } catch {
        res.status(400).json({
          code: "INVALID_AUDIO",
          error: "The uploaded audio could not be decoded.",
          retryable: false
        });
        return;
      }
      const validation = validateAudioPayload({
        sizeBytes: audioBuffer.byteLength,
        mimeType: rawMime,
        fileName
      });
      if (!validation.ok) {
        res.status(validation.code === "AUDIO_TOO_LARGE" ? 413 : 400).json({
          code: validation.code,
          error: validation.error,
          retryable: false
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
            code: "EMPTY_TRANSCRIPT",
            error: "No intelligible spoken teaching content was detected in this audio. Please record clearly or upload another audio file.",
            retryable: false
          });
          return;
        }
        res.json({
          transcriptText: cleaned.transcriptText,
          hasInaudible: cleaned.hasInaudible,
          modelUsed,
          mimeType: validation.mimeType
        });
      } catch (err) {
        const mapped = mapGeminiError(err);
        res.status(mapped.status).json({
          code: mapped.code,
          error: mapped.error,
          retryable: mapped.retryable
        });
      }
    }
  );
  app.post(
    "/api/audio/generate-materials",
    express.json({ limit: "512kb" }),
    async (req, res) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: "MISSING_API_KEY",
          error: "Gemini is not configured on the server. Please verify GEMINI_API_KEY in the Settings > Secrets panel.",
          retryable: false
        });
        return;
      }
      const body = req.body;
      const transcriptText = typeof body?.transcriptText === "string" ? body.transcriptText.trim() : "";
      if (!transcriptText) {
        res.status(400).json({
          code: "EMPTY_TRANSCRIPT",
          error: "A transcript is required before generating teaching materials.",
          retryable: false
        });
        return;
      }
      const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
      const department = typeof body?.department === "string" && body.department.trim() ? body.department.trim() : "Orthopaedics";
      const audience = body?.audience === "Medical Students" || body?.audience === "Engineering Students" || body?.audience === "Medical & Engineering" ? body.audience : "Medical & Engineering";
      const durationSeconds = typeof body?.durationSeconds === "number" && Number.isFinite(body.durationSeconds) ? Math.max(1, Math.round(body.durationSeconds)) : 60;
      const markers = Array.isArray(body?.markers) ? body.markers.filter((m) => typeof m === "string").slice(0, 20) : [];
      try {
        const promptInput = buildMaterialsPromptInput({
          transcriptText: transcriptText.slice(0, MAX_TRANSCRIPT_CHARS),
          topic,
          department,
          audience,
          durationSeconds,
          markers
        });
        const rawJson = await generateTeachingMaterialsWithGemini(ai, promptInput);
        const materials = parseGeneratedMaterials(rawJson, {
          topic,
          department,
          transcriptText
        });
        res.json({
          materials,
          modelUsed: MATERIALS_GENERATION_MODEL
        });
      } catch (err) {
        const mapped = mapGeminiError(err);
        res.status(mapped.status).json({
          code: mapped.code,
          error: mapped.error,
          retryable: mapped.retryable
        });
      }
    }
  );
  app.use(express.json({ limit: "256kb" }));
  app.post("/api/assistant", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: "MISSING_API_KEY",
        error: "Gemini is not configured on the server. Please verify GEMINI_API_KEY in the Settings > Secrets panel.",
        retryable: false
      });
      return;
    }
    const body = req.body;
    const question = typeof body?.question === "string" ? body.question.trim() : "";
    if (!question) {
      res.status(400).json({
        code: "EMPTY_QUESTION",
        error: "Please enter a question about this teaching session.",
        retryable: false
      });
      return;
    }
    if (question.length > MAX_QUESTION_LENGTH) {
      res.status(400).json({
        code: "QUESTION_TOO_LONG",
        error: `Please keep your question under ${MAX_QUESTION_LENGTH} characters.`,
        retryable: false
      });
      return;
    }
    if (!body?.session || typeof body.session !== "object") {
      res.status(400).json({
        code: "MISSING_SESSION",
        error: "Approved teaching session context is required to answer.",
        retryable: false
      });
      return;
    }
    const session = body.session;
    if (typeof session.title !== "string" || !session.title.trim()) {
      res.status(400).json({
        code: "INVALID_SESSION",
        error: "Session title is missing from the request.",
        retryable: false
      });
      return;
    }
    const perspective = isValidPerspective(body.perspective) ? body.perspective : "common";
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
        model: GEMINI_MODEL
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({
        code: mapped.code,
        error: mapped.error,
        retryable: mapped.retryable
      });
    }
  });
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `WardLearn server listening on http://localhost:${PORT} (model: ${GEMINI_MODEL})`
    );
  });
}
createServer().catch((err) => {
  console.error("Failed to start WardLearn server:", err);
  process.exit(1);
});
