import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  RotateCcw,
  ShieldCheck,
  Target,
} from 'lucide-react';
import type {
  AdaptiveQuestion,
  AdaptiveQuestionType,
  PerspectiveMode,
  RevisionRecommendation,
  SessionRevisionProgress,
  TeachingSession,
  TopicStatus,
} from '../../types';
import {
  buildRecommendations,
  evaluateShortAnswer,
  generateAdaptiveQuestions,
  getSessionProgressSummary,
  getWeakTopics,
  selectNextAdaptiveQuestion,
} from '../../utils/revisionEngine';

interface ReviseThisSessionProps {
  session: TeachingSession;
  studentName: string;
  revisionProgress?: SessionRevisionProgress;
  masteredFlashcardIds: string[];
  onRecordAttempt: (
    session: TeachingSession,
    question: AdaptiveQuestion,
    correct: boolean,
    studentResponse: string
  ) => void;
  onOpenPerspective: (session: TeachingSession, perspective: PerspectiveMode) => void;
  onOpenFlashcards: () => void;
}

const QUESTION_TYPE_LABELS: Record<AdaptiveQuestionType, string> = {
  mcq: 'Multiple-choice',
  short_answer: 'Short-answer',
  understanding: 'Understanding',
  clinical_reasoning: 'Clinical reasoning',
};

const TOPIC_STATUS_STYLES: Record<
  TopicStatus,
  { label: string; className: string }
> = {
  mastered: {
    label: 'Mastered',
    className: 'bg-[#E6F6F4] text-[#0F766E] border-[#0F766E]/25',
  },
  needs_revision: {
    label: 'Needs revision',
    className: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  },
  practicing: {
    label: 'Practicing',
    className: 'bg-[#FEF9C3]/60 text-[#854D0E] border-[#FDE68A]',
  },
  not_started: {
    label: 'Not started',
    className: 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]',
  },
};

export function ReviseThisSession({
  session,
  studentName,
  revisionProgress,
  masteredFlashcardIds,
  onRecordAttempt,
  onOpenPerspective,
  onOpenFlashcards,
}: ReviseThisSessionProps) {
  const allQuestions = useMemo(
    () => generateAdaptiveQuestions(session),
    [session]
  );

  const [focusTopicId, setFocusTopicId] = useState<string | null>(null);
  const [missedOnly, setMissedOnly] = useState(false);
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);

  // Per-question answer draft & feedback
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [shortAnswerText, setShortAnswerText] = useState('');
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    studentResponse: string;
    matchedKeywords?: string[];
    missedKeywords?: string[];
  } | null>(null);

  // Reset local draft state when switching sessions
  useEffect(() => {
    setFocusTopicId(null);
    setMissedOnly(false);
    setSelectedOption(null);
    setShortAnswerText('');
    setFeedback(null);
    const next = selectNextAdaptiveQuestion(allQuestions, revisionProgress);
    setActiveQuestionId(next?.id ?? null);
    // Intentionally reset only on session or student change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, studentName]);

  const activeQuestion =
    allQuestions.find((q) => q.id === activeQuestionId) ??
    selectNextAdaptiveQuestion(allQuestions, revisionProgress, {
      topicId: focusTopicId,
      missedOnly,
    }) ??
    null;

  const summary = useMemo(
    () => getSessionProgressSummary(session, revisionProgress),
    [session, revisionProgress]
  );
  const weakTopics = useMemo(
    () => getWeakTopics(session, revisionProgress),
    [session, revisionProgress]
  );
  const recommendations = useMemo(
    () => buildRecommendations(session, revisionProgress, masteredFlashcardIds),
    [session, revisionProgress, masteredFlashcardIds]
  );

  const masteryPercent =
    summary.totalTopics > 0
      ? Math.round((summary.topicsMastered / summary.totalTopics) * 100)
      : 0;
  const practicedPercent =
    summary.totalTopics > 0
      ? Math.round((summary.topicsPracticed / summary.totalTopics) * 100)
      : 0;

  const jumpToQuestion = (opts?: {
    topicId?: string | null;
    missedOnly?: boolean;
    excludeCurrent?: boolean;
  }) => {
    const nextTopicId =
      opts && 'topicId' in opts ? (opts.topicId ?? null) : focusTopicId;
    const nextMissedOnly =
      opts && 'missedOnly' in opts ? Boolean(opts.missedOnly) : missedOnly;
    setFocusTopicId(nextTopicId);
    setMissedOnly(nextMissedOnly);
    setSelectedOption(null);
    setShortAnswerText('');
    setFeedback(null);

    const next = selectNextAdaptiveQuestion(allQuestions, revisionProgress, {
      topicId: nextTopicId,
      missedOnly: nextMissedOnly,
      excludeQuestionId: opts?.excludeCurrent ? activeQuestion?.id : null,
    });
    setActiveQuestionId(next?.id ?? null);
  };

  const handleCheckAnswer = () => {
    if (!activeQuestion || feedback) return;

    if (activeQuestion.type === 'short_answer') {
      const trimmed = shortAnswerText.trim();
      if (!trimmed) return;
      const evalResult = evaluateShortAnswer(
        trimmed,
        activeQuestion.acceptedKeywords ?? []
      );
      setFeedback({
        correct: evalResult.correct,
        studentResponse: trimmed,
        matchedKeywords: evalResult.matchedKeywords,
        missedKeywords: evalResult.missedKeywords,
      });
      onRecordAttempt(session, activeQuestion, evalResult.correct, trimmed);
      return;
    }

    if (selectedOption === null || !activeQuestion.options) return;
    const correct = selectedOption === activeQuestion.correctIndex;
    const responseLabel = activeQuestion.options[selectedOption] ?? '';
    setFeedback({ correct, studentResponse: responseLabel });
    onRecordAttempt(session, activeQuestion, correct, responseLabel);
  };

  const handleRecommendationAction = (rec: RevisionRecommendation) => {
    if (rec.actionType === 'practice_topic' && rec.topicId) {
      jumpToQuestion({ topicId: rec.topicId, missedOnly: false });
      return;
    }
    if (rec.actionType === 'retake_missed') {
      jumpToQuestion({ topicId: null, missedOnly: true });
      return;
    }
    if (rec.actionType === 'open_perspective' && rec.perspective) {
      onOpenPerspective(session, rec.perspective);
      return;
    }
    if (rec.actionType === 'open_flashcards') {
      onOpenFlashcards();
    }
  };

  const focusedTopicName = focusTopicId
    ? summary.topicRows.find((r) => r.topic.id === focusTopicId)?.topic.name
    : null;

  return (
    <div className="space-y-6">
      {/* Session Progress Overview */}
      <section className="rounded-2xl bg-white border border-[#D7E5DD] p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#0F766E] inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Revise This Session · {studentName}
            </p>
            <h3 className="text-lg font-bold text-[#172554]">
              Session learning progress
            </h3>
          </div>
          <span className="text-xs text-[#475569]">
            Grounded strictly in approved session content
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-3.5 space-y-1">
            <p className="text-xs text-[#475569]">Topics practiced</p>
            <p className="text-xl font-bold text-[#172554] tabular-nums">
              {summary.topicsPracticed}/{summary.totalTopics}
            </p>
            <div className="h-1.5 rounded-full bg-[#E6F6F4] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0F766E] transition-all duration-300"
                style={{ width: `${practicedPercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-3.5 space-y-1">
            <p className="text-xs text-[#475569]">Topics mastered</p>
            <p className="text-xl font-bold text-[#0F766E] tabular-nums">
              {summary.topicsMastered}/{summary.totalTopics}
            </p>
            <div className="h-1.5 rounded-full bg-[#E6F6F4] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0F766E] transition-all duration-300"
                style={{ width: `${masteryPercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-3.5 space-y-1">
            <p className="text-xs text-[#475569]">Answers (right / wrong)</p>
            <p className="text-xl font-bold text-[#172554] tabular-nums">
              {summary.correctAnswers}
              <span className="text-sm font-medium text-[#64748B]"> / </span>
              <span className={summary.incorrectAnswers > 0 ? 'text-[#B91C1C]' : 'text-[#172554]'}>
                {summary.incorrectAnswers}
              </span>
            </p>
            <p className="text-[11px] text-[#475569] tabular-nums">
              {summary.totalAnswered > 0
                ? `${summary.accuracyPercent}% accuracy`
                : 'No attempts yet'}
            </p>
          </div>

          <div className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-3.5 space-y-1">
            <p className="text-xs text-[#475569]">Quiz attempts</p>
            <p className="text-xl font-bold text-[#172554] tabular-nums">
              {summary.quizAttempts}
            </p>
            <p className="text-[11px] text-[#475569] tabular-nums">
              {summary.topicsToStrengthen > 0
                ? `${summary.topicsToStrengthen} topic${summary.topicsToStrengthen > 1 ? 's need' : ' needs'} review`
                : '2 consecutive right to master'}
            </p>
          </div>
        </div>

        <p className="text-[11px] text-[#64748B]">
          DEMO DATA — NOT FOR REAL PATIENTS. Revision progress tracks study activity only and does not prove clinical competence.
        </p>
      </section>

      {/* Main Split: Adaptive Question Card + Guidance Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Adaptive Practice Question */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-[#D7E5DD] p-5 md:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#172554]">
                Adaptive practice question
              </h3>
              <p className="text-xs text-[#475569]">
                Questions adapt to your progress and missed topics from this approved session.
              </p>
            </div>
            {(focusedTopicName || missedOnly) && (
              <button
                type="button"
                onClick={() => jumpToQuestion({ topicId: null, missedOnly: false })}
                className="text-xs font-semibold text-[#0F766E] hover:text-[#0D645D] cursor-pointer"
              >
                Show all topics
              </button>
            )}
          </div>

          {(focusedTopicName || missedOnly) && (
            <div className="rounded-xl bg-[#E6F6F4] border border-[#0F766E]/20 px-3.5 py-2 text-xs font-medium text-[#172554]">
              {missedOnly
                ? 'Focused queue: Retaking previously missed questions'
                : `Focused topic: ${focusedTopicName}`}
            </div>
          )}

          {activeQuestion ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-[#F0FDF4] border border-[#D7E5DD] font-semibold text-[#172554]">
                  {QUESTION_TYPE_LABELS[activeQuestion.type]}
                </span>
                <span className="text-[#475569]">
                  Topic:{' '}
                  <span className="font-semibold text-[#172554]">
                    {activeQuestion.topicName}
                  </span>
                </span>
                <span aria-hidden="true" className="text-[#94A3B8]">
                  ·
                </span>
                <span className="text-[#0F766E] font-medium">
                  {activeQuestion.sourceSection}
                </span>
              </div>

              <p className="text-base font-semibold text-[#172554] leading-snug">
                {activeQuestion.prompt}
              </p>

              {activeQuestion.disclaimerNote && (
                <p className="text-[11px] text-[#64748B]">
                  {activeQuestion.disclaimerNote}
                </p>
              )}

              {activeQuestion.type === 'short_answer' ? (
                <div className="space-y-2">
                  <label
                    htmlFor="short-answer-input"
                    className="block text-xs font-medium text-[#475569]"
                  >
                    Write 1–2 short sentences using key concepts from the approved session:
                  </label>
                  <textarea
                    id="short-answer-input"
                    rows={3}
                    disabled={Boolean(feedback)}
                    value={shortAnswerText}
                    onChange={(e) => setShortAnswerText(e.target.value)}
                    placeholder="Type your explanation here..."
                    className="w-full rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] px-4 py-3 text-sm text-[#172554] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 disabled:opacity-75"
                  />
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(activeQuestion.options ?? []).map((opt, idx) => {
                    const isSelected = selectedOption === idx;
                    const isCorrect = idx === activeQuestion.correctIndex;
                    let optionStyle =
                      'bg-[#F7FCF9] border-[#D7E5DD] text-[#172554] hover:bg-white';
                    if (feedback) {
                      if (isCorrect) {
                        optionStyle =
                          'bg-[#E6F6F4] border-[#0F766E] text-[#172554] font-semibold';
                      } else if (isSelected && !isCorrect) {
                        optionStyle =
                          'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]';
                      }
                    } else if (isSelected) {
                      optionStyle =
                        'bg-[#E6F6F4] border-[#0F766E] text-[#172554] font-semibold';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => setSelectedOption(idx)}
                        aria-pressed={isSelected}
                        className={`w-full min-h-[46px] px-4 py-3 rounded-xl border text-left text-sm leading-snug transition-colors cursor-pointer disabled:cursor-default ${optionStyle}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}

              {!feedback ? (
                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    disabled={
                      activeQuestion.type === 'short_answer'
                        ? shortAnswerText.trim().length === 0
                        : selectedOption === null
                    }
                    onClick={handleCheckAnswer}
                    className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] disabled:opacity-45 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    Check answer
                  </button>
                </div>
              ) : (
                <div
                  role="status"
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    feedback.correct
                      ? 'bg-[#E6F6F4] border-[#0F766E]/30'
                      : 'bg-[#FEF2F2] border-[#FECACA]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {feedback.correct ? (
                      <CheckCircle2 className="h-4 w-4 text-[#0F766E] shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0" />
                    )}
                    <p
                      className={`text-sm font-bold ${
                        feedback.correct ? 'text-[#0F766E]' : 'text-[#991B1B]'
                      }`}
                    >
                      {feedback.correct
                        ? 'Correct — grounded in approved teaching'
                        : 'Not quite — worth reviewing this topic'}
                    </p>
                  </div>

                  <p className="text-xs leading-relaxed text-[#172554]">
                    <span className="font-semibold">Simple explanation:</span>{' '}
                    {activeQuestion.explanation}
                  </p>

                  {activeQuestion.type === 'short_answer' && (
                    <div className="text-xs text-[#334155] space-y-1 pt-1 border-t border-[#D7E5DD]/70">
                      <p>
                        <span className="font-semibold text-[#172554]">
                          Approved definition:
                        </span>{' '}
                        {activeQuestion.referenceAnswer}
                      </p>
                      {feedback.matchedKeywords && feedback.matchedKeywords.length > 0 && (
                        <p className="text-[#0F766E]">
                          Key concepts matched: {feedback.matchedKeywords.join(', ')}
                        </p>
                      )}
                      {feedback.missedKeywords && feedback.missedKeywords.length > 0 && (
                        <p className="text-[#475569]">
                          Key concepts to include: {feedback.missedKeywords.join(', ')}
                        </p>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] font-medium text-[#475569]">
                    Approved session reference: {activeQuestion.topicName} ({activeQuestion.sourceSection})
                  </p>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    {!feedback.correct && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOption(null);
                          setShortAnswerText('');
                          setFeedback(null);
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl bg-white border border-[#D7E5DD] text-xs font-semibold text-[#172554] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Try again
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => jumpToQuestion({ excludeCurrent: true })}
                      className="min-h-[40px] px-4 rounded-xl bg-[#172554] hover:bg-[#0F172A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      Next question
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#475569]">
              No practice questions are available for this session yet.
            </p>
          )}
        </section>

        {/* Right: Topics to Strengthen + Recommended Next */}
        <div className="lg:col-span-5 space-y-5">
          {/* Topics to Strengthen */}
          <section className="rounded-2xl bg-white border border-[#D7E5DD] p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[#B91C1C]" />
              <h3 className="text-base font-bold text-[#172554]">
                Topics to Strengthen
              </h3>
            </div>
            {weakTopics.length === 0 ? (
              <p className="text-xs leading-relaxed text-[#475569]">
                Topics where you repeatedly miss questions will appear here with targeted revision links.
              </p>
            ) : (
              <div className="space-y-3">
                {weakTopics.map((topic) => (
                  <div
                    key={topic.topicId}
                    className="rounded-xl bg-[#FEF2F2]/70 border border-[#FECACA] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#172554]">
                          {topic.topicName}
                        </p>
                        <p className="text-[11px] text-[#475569]">
                          {topic.sourceSection} · {topic.correct}/{topic.attempts} correct
                        </p>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-[#7F1D1D]">
                      {topic.gapExplanation}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        jumpToQuestion({ topicId: topic.topicId, missedOnly: false })
                      }
                      className="min-h-[36px] px-3 rounded-lg bg-white hover:bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-semibold text-[#991B1B] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      Practice Again
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recommended Next */}
          <section className="rounded-2xl bg-white border border-[#D7E5DD] p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#0F766E]" />
              <h3 className="text-base font-bold text-[#172554]">
                Recommended Next
              </h3>
            </div>
            {recommendations.length === 0 ? (
              <p className="text-xs leading-relaxed text-[#475569]">
                All session topics are currently mastered. Keep revisiting flashcards periodically to reinforce long-term memory.
              </p>
            ) : (
              <div className="space-y-2.5">
                {recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-[#172554] leading-snug">
                        {rec.title}
                      </p>
                      <p className="text-[11px] text-[#475569] leading-relaxed">
                        {rec.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRecommendationAction(rec)}
                      className="min-h-[34px] px-3 rounded-lg bg-white hover:bg-[#E6F6F4] border border-[#D7E5DD] text-[11px] font-semibold text-[#0F766E] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {rec.actionLabel}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Topic Breakdown Table */}
      <section className="rounded-2xl bg-white border border-[#D7E5DD] p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#0F766E]" />
            <h3 className="text-base font-bold text-[#172554]">
              Topic mastery checklist
            </h3>
          </div>
          <span className="text-xs text-[#475569]">
            Requires 2 consecutive correct answers to master
          </span>
        </div>

        <div className="divide-y divide-[#E6F0EA]">
          {summary.topicRows.map((row) => {
            const badge = TOPIC_STATUS_STYLES[row.status];
            return (
              <div
                key={row.topic.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[#172554]">
                      {row.topic.name}
                    </p>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] tabular-nums">
                    {row.topic.sourceSection} ·{' '}
                    {row.attempts > 0
                      ? `${row.correct}/${row.attempts} correct (${row.consecutiveCorrect} in a row)`
                      : 'Not practiced yet'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    jumpToQuestion({ topicId: row.topic.id, missedOnly: false })
                  }
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#F0FDF4] hover:bg-[#E6F6F4] border border-[#D7E5DD] text-xs font-semibold text-[#172554] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  Practice
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
