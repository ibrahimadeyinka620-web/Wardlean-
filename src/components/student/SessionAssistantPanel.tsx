import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AssistantMessage,
  PerspectiveMode,
  TeachingSession,
} from '../../types';
import {
  extractApprovedSessionPayload,
  MAX_HISTORY_MESSAGES,
  type AssistantHistoryTurn,
} from '../../utils/assistantPrompt';

interface SessionAssistantPanelProps {
  session: TeachingSession;
  perspective: PerspectiveMode;
  messages: AssistantMessage[];
  onAppendMessages: (sessionId: string, messages: AssistantMessage[]) => void;
  onClearMessages: (sessionId: string) => void;
}

const SUGGESTED_PROMPTS = [
  'Explain this concept in simple words.',
  'Help me understand this terminology.',
  'Explain this from an engineering perspective.',
  'What should I study further?',
];

const PERSPECTIVE_LABELS: Record<PerspectiveMode, string> = {
  common: 'Common Foundation',
  medical: 'Medical Perspective',
  engineering: 'Engineering Perspective',
};

export function SessionAssistantPanel({
  session,
  perspective,
  messages,
  onAppendMessages,
  onClearMessages,
}: SessionAssistantPanelProps) {
  const [promptInput, setPromptInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    lastQuestion: string;
    retryable: boolean;
  } | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, isLoading, errorState]);

  const askAssistant = async (rawQuestion: string, appendUserTurn = true) => {
    const clean = rawQuestion.trim();
    if (!clean || isLoading) return;

    setErrorState(null);
    setIsLoading(true);

    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: AssistantMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: clean,
      timestampLabel: nowLabel,
      perspective,
    };

    // Build history payload before appending current question
    const historyPayload: AssistantHistoryTurn[] = messages
      .filter((m) => m.text && m.text.trim().length > 0)
      .slice(-MAX_HISTORY_MESSAGES)
      .map((m) => ({
        role: m.role,
        text: m.additionalExplanation
          ? `${m.text}\n\nAdditional AI Explanation: ${m.additionalExplanation}`
          : m.text,
      }));

    if (appendUserTurn) {
      onAppendMessages(session.id, [userMsg]);
      setPromptInput('');
    }

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          perspective,
          session: extractApprovedSessionPayload(session),
          history: historyPayload,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        retryable?: boolean;
        coveredInSession?: boolean;
        sessionGroundedAnswer?: string;
        additionalExplanation?: string | null;
        groundedSources?: string[];
        model?: string;
      };

      if (!response.ok || !data.sessionGroundedAnswer) {
        setErrorState({
          message:
            data.error ??
            'The AI assistant could not reach Gemini right now. Please try again.',
          lastQuestion: clean,
          retryable: data.retryable ?? true,
        });
        return;
      }

      const botMsg: AssistantMessage = {
        id: `msg-a-${Date.now() + 1}`,
        role: 'assistant',
        text: data.sessionGroundedAnswer,
        coveredInSession: data.coveredInSession,
        additionalExplanation: data.additionalExplanation ?? null,
        groundedSources: data.groundedSources ?? [],
        perspective,
        model: data.model,
        timestampLabel: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      onAppendMessages(session.id, [botMsg]);
    } catch {
      setErrorState({
        message:
          'Network error while contacting the WardLearn server. Check your connection and try again.',
        lastQuestion: clean,
        retryable: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void askAssistant(promptInput, true);
  };

  return (
    <aside
      aria-label="Session-grounded AI learning assistant"
      className="rounded-2xl bg-white border border-[#D7E5DD] flex flex-col h-full overflow-hidden"
    >
      {/* Header */}
      <div className="p-4 border-b border-[#E6F0EA] bg-[#F7FCF9] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#172554] flex items-center gap-2">
            <MessageSquareText className="h-4 w-4 text-[#0F766E] shrink-0" />
            AI Learning Assistant
          </h3>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setErrorState(null);
                onClearMessages(session.id);
              }}
              aria-label="Clear assistant conversation"
              className="min-h-[30px] px-2 rounded-lg text-[11px] font-medium text-[#475569] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>
        <p className="text-xs text-[#475569] leading-snug">
          Powered by Gemini · Tailored to{' '}
          <span className="font-semibold text-[#172554]">
            {PERSPECTIVE_LABELS[perspective]}
          </span>
        </p>
        <p className="text-[11px] text-[#64748B]">
          Educational aid only — not medically reviewed or patient-specific advice.
        </p>
      </div>

      {/* Messages Area */}
      <div
        ref={messagesContainerRef}
        aria-live="polite"
        className="p-4 flex-1 space-y-3.5 overflow-y-auto max-h-[380px] min-h-[210px]"
      >
        {messages.length === 0 && !isLoading && !errorState ? (
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#475569]">
              Suggested questions based on this approved session:
            </p>
            <div className="flex flex-col gap-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isLoading}
                  onClick={() => void askAssistant(prompt, true)}
                  className="text-left min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F0FDF4] hover:bg-[#E6F6F4] border border-[#D7E5DD] text-xs font-medium text-[#172554] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div
                    key={msg.id}
                    className="rounded-xl p-3 text-xs leading-relaxed bg-[#172554] text-white ml-6"
                  >
                    <p className="whitespace-pre-line">{msg.text}</p>
                  </div>
                );
              }

              const notCovered = msg.coveredInSession === false;
              const sources = msg.groundedSources ?? [];

              return (
                <div key={msg.id} className="space-y-2 mr-1">
                  {/* Primary Session-Grounded Answer Block */}
                  <div
                    className={`rounded-xl p-3.5 text-xs leading-relaxed space-y-2 border ${
                      notCovered
                        ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#172554]'
                        : 'bg-[#F7FCF9] border-[#D7E5DD] text-[#172554]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                      {notCovered ? (
                        <span className="font-semibold text-[#B45309]">
                          Not covered in approved session
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0F766E]">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                          Grounded in approved session
                        </span>
                      )}
                      {msg.perspective && (
                        <span className="text-[#64748B]">
                          {PERSPECTIVE_LABELS[msg.perspective]}
                        </span>
                      )}
                    </div>

                    <p className="whitespace-pre-line text-[#172554]">
                      {msg.text}
                    </p>

                    {sources.length > 0 && (
                      <p className="pt-2 border-t border-[#D7E5DD]/80 text-[11px] text-[#475569]">
                        Sources: {sources.join(' · ')}
                      </p>
                    )}

                    {msg.simulated && msg.sourceLabel && (
                      <p className="pt-2 border-t border-[#D7E5DD]/80 text-[11px] text-[#64748B]">
                        Earlier demo message · {msg.sourceLabel}
                      </p>
                    )}
                  </div>

                  {/* Distinct Additional AI Explanation Block */}
                  {msg.additionalExplanation && (
                    <div className="rounded-xl p-3.5 text-xs leading-relaxed bg-white border border-[#CBD5E1] space-y-1.5">
                      <p className="text-[11px] font-semibold text-[#172554]">
                        Additional AI Explanation
                      </p>
                      <p className="whitespace-pre-line text-[#334155]">
                        {msg.additionalExplanation}
                      </p>
                      <p className="pt-1 text-[10px] text-[#64748B]">
                        General educational context — separate from doctor-approved session content.
                      </p>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Loading State */}
            {isLoading && (
              <div
                role="status"
                className="rounded-xl p-3.5 bg-[#F7FCF9] border border-[#D7E5DD] flex items-center gap-2.5 text-xs text-[#334155]"
              >
                <Loader2 className="h-4 w-4 text-[#0F766E] animate-spin shrink-0" />
                <span>Checking approved session material with Gemini...</span>
              </div>
            )}

            {/* Error State (never silently fakes a response) */}
            {errorState && (
              <div
                role="alert"
                className="rounded-xl p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#DC2626]" />
                  <p className="leading-relaxed">{errorState.message}</p>
                </div>
                {errorState.retryable && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void askAssistant(errorState.lastQuestion, false)}
                    className="min-h-[34px] px-3 rounded-lg bg-white border border-[#FECACA] text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEE2E2] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retry question
                  </button>
                )}
              </div>
            )}

            {/* Compact follow-up prompts */}
            {!isLoading && messages.length > 0 && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {SUGGESTED_PROMPTS.slice(0, 2).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void askAssistant(prompt, true)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#F0FDF4] hover:bg-[#E6F6F4] border border-[#D7E5DD] text-[11px] font-medium text-[#172554] cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Chat Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-[#E6F0EA] flex items-center gap-2 bg-white"
      >
        <input
          type="text"
          value={promptInput}
          disabled={isLoading}
          onChange={(e) => setPromptInput(e.target.value)}
          placeholder="Ask about this session..."
          aria-label="Ask the session learning assistant"
          className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-xs text-[#172554] placeholder:text-[#64748B] focus:bg-white focus:border-[#0F766E] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isLoading || !promptInput.trim()}
          aria-label="Send question"
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0F766E] hover:bg-[#0D645D] disabled:opacity-45 text-white flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </form>
    </aside>
  );
}
