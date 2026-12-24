import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  AudienceType,
  PendingAudioCapture,
  TeachingSession,
} from '../../types';
import {
  buildTranscribedDraftSession,
  type GeneratedMaterialsPayload,
} from '../../utils/transcription';

interface AIProcessingScreenProps {
  topic: string;
  department: string;
  audience: AudienceType;
  markers: string[];
  pendingAudio: PendingAudioCapture | null;
  onDeleteAudio: () => void;
  onComplete: (draftSession: TeachingSession) => void;
  onBackToCapture: () => void;
}

const STAGES = [
  {
    id: 'prepare',
    label: 'Preparing teaching audio',
    detail: 'Validating audio format and encoding for secure server upload',
  },
  {
    id: 'transcribe',
    label: 'Transcribing speech with Gemini',
    detail: 'Converting recorded teaching audio into verbatim transcript text',
  },
  {
    id: 'generate',
    label: 'Generating teaching materials',
    detail:
      'Structuring summary, key points, terminology, perspectives, and study deck from the transcript',
  },
  {
    id: 'draft',
    label: 'Preparing doctor review draft',
    detail: 'Highlighting uncertain segments before clinician inspection',
  },
];

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('Failed to encode audio payload.'));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.onerror = () => reject(new Error('Could not read audio data from memory.'));
    reader.readAsDataURL(blob);
  });
}

export function AIProcessingScreen({
  topic,
  department,
  audience,
  markers,
  pendingAudio,
  onDeleteAudio,
  onComplete,
  onBackToCapture,
}: AIProcessingScreenProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [errorState, setErrorState] = useState<string | null>(null);
  const [transcriptionResult, setTranscriptionResult] = useState<{
    transcriptText: string;
    modelUsed: string;
    hasInaudible: boolean;
  } | null>(null);
  const [audioDeletedEarly, setAudioDeletedEarly] = useState(false);

  const startedRef = useRef(false);
  const completedRef = useRef(false);
  const cancelledRef = useRef(false);

  const runPipeline = useCallback(
    async (existingTranscript?: {
      transcriptText: string;
      modelUsed: string;
      hasInaudible: boolean;
    }) => {
      if (completedRef.current) return;
      setErrorState(null);

      try {
        let currentTranscript = existingTranscript ?? transcriptionResult;

        if (!currentTranscript) {
          if (!pendingAudio) {
            setErrorState(
              'Audio data is missing from memory. Please return and record or upload your audio again.'
            );
            return;
          }

          setActiveIndex(0);
          const audioBase64 = await blobToBase64(pendingAudio.blob);
          if (cancelledRef.current) return;

          setActiveIndex(1);
          const transcribeRes = await fetch('/api/audio/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64,
              mimeType: pendingAudio.mimeType,
              fileName: pendingAudio.fileName,
            }),
          });

          const transcribeData = (await transcribeRes.json().catch(() => ({}))) as {
            transcriptText?: string;
            modelUsed?: string;
            hasInaudible?: boolean;
            error?: string;
          };

          if (cancelledRef.current) return;

          if (!transcribeRes.ok || !transcribeData.transcriptText) {
            setErrorState(
              transcribeData.error ??
                'Audio transcription failed. Please verify your audio or retry.'
            );
            return;
          }

          currentTranscript = {
            transcriptText: transcribeData.transcriptText,
            modelUsed: transcribeData.modelUsed ?? 'gemini-3.5-transcribe',
            hasInaudible: Boolean(transcribeData.hasInaudible),
          };
          setTranscriptionResult(currentTranscript);
        }

        // Step 3: Generate grounded WardLearn teaching materials from the real transcript
        setActiveIndex(2);
        const genRes = await fetch('/api/audio/generate-materials', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcriptText: currentTranscript.transcriptText,
            topic,
            department,
            audience,
            durationSeconds: pendingAudio?.durationSeconds ?? 30,
            markers,
          }),
        });

        const genData = (await genRes.json().catch(() => ({}))) as {
          materials?: GeneratedMaterialsPayload;
          error?: string;
        };

        if (cancelledRef.current) return;

        if (!genRes.ok || !genData.materials) {
          setErrorState(
            genData.error ??
              'Could not generate structured teaching materials from the transcript.'
          );
          return;
        }

        setActiveIndex(3);
        const draft = buildTranscribedDraftSession({
          materials: genData.materials,
          department,
          audience,
          durationSeconds: pendingAudio?.durationSeconds ?? 30,
          sourceType: pendingAudio?.sourceType ?? 'microphone',
          transcriptionModel: currentTranscript.modelUsed,
        });

        if (currentTranscript.hasInaudible && (!draft.uncertainNotes || draft.uncertainNotes.length === 0)) {
          draft.uncertainNotes = [
            'Parts of the recording were marked [inaudible]. Please inspect the transcript before approving.',
          ];
        }

        setActiveIndex(4);
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete(draft);
        }
      } catch {
        if (!cancelledRef.current) {
          setErrorState(
            'Network error while communicating with the WardLearn Gemini server. Please check your connection and retry.'
          );
        }
      }
    },
    [audience, department, markers, onComplete, pendingAudio, topic, transcriptionResult]
  );

  useEffect(() => {
    cancelledRef.current = false;
    if (!startedRef.current) {
      startedRef.current = true;
      void runPipeline();
    }
    return () => {
      cancelledRef.current = true;
    };
  }, [runPipeline]);

  const progressPercent = Math.min(100, Math.round((activeIndex / STAGES.length) * 100));

  return (
    <div className="wl-fade-in max-w-xl mx-auto">
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 md:p-8 space-y-6">
        <div className="space-y-2 text-center">
          <p className="text-xs font-medium text-[#0F766E]">
            Server-Side Gemini Audio Pipeline · DEMO DATA — NOT FOR REAL PATIENTS
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-[#172554]">
            Transcribing &amp; organizing teaching material
          </h2>
          <p className="text-sm text-[#475569]">
            {topic.trim() || `${department} Teaching Round`} · {department}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
            <span>Progress</span>
            <span className="font-mono tabular-nums text-[#172554]">
              {progressPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full rounded-full bg-[#E6F6F4] overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[#0F766E] transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Stage List */}
        <ol className="divide-y divide-[#E6F0EA] border border-[#E6F0EA] rounded-xl overflow-hidden">
          {STAGES.map((stage, index) => {
            const done = activeIndex > index;
            const current = activeIndex === index && !errorState;
            const failedHere = activeIndex === index && Boolean(errorState);
            return (
              <li
                key={stage.id}
                className={`p-4 flex items-center gap-3.5 transition-colors ${
                  failedHere
                    ? 'bg-[#FEF2F2]'
                    : current
                      ? 'bg-[#F7FCF9]'
                      : 'bg-white'
                }`}
              >
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    failedHere
                      ? 'bg-[#FEE2E2] text-[#DC2626]'
                      : done
                        ? 'bg-[#0F766E] text-white'
                        : current
                          ? 'bg-[#E6F6F4] text-[#0F766E]'
                          : 'bg-[#F1F5F9] text-[#94A3B8]'
                  }`}
                >
                  {failedHere ? (
                    <AlertCircle className="h-4 w-4" />
                  ) : done ? (
                    <Check className="h-4 w-4" strokeWidth={2.4} />
                  ) : current ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span className="text-xs font-semibold tabular-nums">
                      {index + 1}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold ${
                      done || current || failedHere ? 'text-[#172554]' : 'text-[#64748B]'
                    }`}
                  >
                    {stage.label}
                  </p>
                  <p className="text-xs text-[#475569]">{stage.detail}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Transcript Preview + Immediate Audio Deletion Option once transcribed */}
        {transcriptionResult && (
          <div className="rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#172554]">
                Transcript captured ({transcriptionResult.modelUsed})
              </p>
              {pendingAudio && !audioDeletedEarly ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAudio();
                    setAudioDeletedEarly(true);
                  }}
                  className="text-xs font-medium text-[#DC2626] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete raw audio now
                </button>
              ) : (
                <span className="text-[11px] font-medium text-[#0F766E]">
                  Raw audio removed from memory
                </span>
              )}
            </div>
            <p className="text-xs text-[#334155] leading-relaxed line-clamp-3">
              {transcriptionResult.transcriptText}
            </p>
          </div>
        )}

        {/* Error & Recovery Controls */}
        {errorState && (
          <div
            role="alert"
            className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 space-y-3 text-xs text-[#991B1B]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
              <p className="leading-relaxed">{errorState}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void runPipeline(transcriptionResult ?? undefined)}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#0D645D] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {transcriptionResult ? 'Retry material generation' : 'Retry transcription'}
              </button>
              <button
                type="button"
                onClick={onBackToCapture}
                className="min-h-[38px] px-3.5 rounded-lg bg-white border border-[#FECACA] text-[#991B1B] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Audio Capture
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
