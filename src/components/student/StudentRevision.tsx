import { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import type {
  AdaptiveQuestion,
  DemoStudentProfile,
  PerspectiveMode,
  StudentProgressState,
  TeachingSession,
} from '../../types';
import { calculateQuizScore, calculateRevisionStats } from '../../utils/workflow';
import {
  getSessionProgressSummary,
  resolveTopicForCategory,
} from '../../utils/revisionEngine';
import { ReviseThisSession } from './ReviseThisSession';

interface StudentRevisionProps {
  sessions: TeachingSession[];
  progress: StudentProgressState;
  students: DemoStudentProfile[];
  activeStudentId: string;
  onSelectStudent: (studentId: string) => void;
  initialSessionId?: string;
  initialMode?: 'revise' | 'flashcards' | 'quiz';
  onRateFlashcard: (cardId: string, status: 'mastered' | 'review') => void;
  onSaveQuizScore: (
    sessionId: string,
    correct: number,
    total: number,
    answers: Record<string, number>
  ) => void;
  onRecordAdaptiveAttempt: (
    session: TeachingSession,
    question: AdaptiveQuestion,
    correct: boolean,
    studentResponse: string
  ) => void;
  onOpenPerspective: (session: TeachingSession, perspective: PerspectiveMode) => void;
}

export function StudentRevision({
  sessions,
  progress,
  students,
  activeStudentId,
  onSelectStudent,
  initialSessionId,
  initialMode = 'revise',
  onRateFlashcard,
  onSaveQuizScore,
  onRecordAdaptiveAttempt,
  onOpenPerspective,
}: StudentRevisionProps) {
  const sharedSessions = sessions.filter((s) => s.status === 'shared');
  const [selectedSessionId, setSelectedSessionId] = useState(
    initialSessionId && sharedSessions.some((s) => s.id === initialSessionId)
      ? initialSessionId
      : sharedSessions[0]?.id ?? ''
  );
  const [mode, setMode] = useState<'revise' | 'flashcards' | 'quiz'>(initialMode);

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const activeSession =
    sharedSessions.find((s) => s.id === selectedSessionId) ?? sharedSessions[0];
  const activeStudent =
    students.find((s) => s.id === activeStudentId) ?? students[0];

  const stats = calculateRevisionStats(
    sessions,
    progress.masteredFlashcardIds,
    progress.quizScores
  );

  if (!activeSession) {
    return (
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-8 text-center">
        <p className="text-sm font-semibold text-[#172554]">
          No shared sessions available for revision yet.
        </p>
      </div>
    );
  }

  const activeSessionRevision = progress.sessionRevision?.[activeSession.id];
  const activeSessionSummary = getSessionProgressSummary(
    activeSession,
    activeSessionRevision
  );

  const cards = activeSession.flashcards;
  const safeCardIndex = Math.min(cardIndex, Math.max(0, cards.length - 1));
  const currentCard = cards[safeCardIndex];
  const currentCardMastered =
    currentCard && progress.masteredFlashcardIds.includes(currentCard.id);

  const quizQuestions = activeSession.quiz;
  const quizResult = calculateQuizScore(answers, quizQuestions);
  const allAnswered =
    quizQuestions.length > 0 &&
    quizQuestions.every((q) => typeof answers[q.id] === 'number');

  const handleSessionChange = (id: string) => {
    setSelectedSessionId(id);
    setCardIndex(0);
    setFlipped(false);
    setAnswers({});
    setQuizSubmitted(false);
  };

  const handleStudentChange = (studentId: string) => {
    onSelectStudent(studentId);
    setCardIndex(0);
    setFlipped(false);
    setAnswers({});
    setQuizSubmitted(false);
  };

  const handleRateCard = (status: 'mastered' | 'review') => {
    if (!currentCard) return;
    onRateFlashcard(currentCard.id, status);
    setFlipped(false);
    if (safeCardIndex < cards.length - 1) {
      setCardIndex(safeCardIndex + 1);
    }
  };

  const handleSubmitQuiz = () => {
    if (!allAnswered) return;
    setQuizSubmitted(true);
    onSaveQuizScore(
      activeSession.id,
      quizResult.correct,
      quizResult.total,
      answers
    );
  };

  const handleRetryQuiz = () => {
    setAnswers({});
    setQuizSubmitted(false);
  };

  return (
    <div className="wl-fade-in space-y-6">
      {/* Header & Progress Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
            <span>Flashcard mastery</span>
            <span className="font-mono text-[#172554] tabular-nums">
              {stats.masteryPercent}%
            </span>
          </div>
          <p className="text-2xl font-bold text-[#172554] tabular-nums">
            {stats.masteredFlashcards}/{stats.totalFlashcards}
          </p>
          <div className="h-1.5 rounded-full bg-[#E6F6F4] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0F766E] transition-all duration-300"
              style={{ width: `${stats.masteryPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5 space-y-1">
          <p className="text-xs font-medium text-[#475569]">Quizzes completed</p>
          <p className="text-2xl font-bold text-[#172554] tabular-nums">
            {stats.quizzesCompleted}/{stats.totalSharedSessions}
          </p>
          <p className="text-xs text-[#475569] tabular-nums">
            {activeSessionSummary.topicsMastered}/{activeSessionSummary.totalTopics} topics mastered in this session
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5 space-y-1">
          <p className="text-xs font-medium text-[#475569]">Average quiz score</p>
          <p className="text-2xl font-bold text-[#0F766E] tabular-nums">
            {stats.quizzesCompleted > 0 ? `${stats.averageQuizPercent}%` : '—'}
          </p>
          <p className="text-xs text-[#475569]">
            Saved locally for {activeStudent.name}
          </p>
        </div>
      </div>

      {/* Session Selector, Learner Selector & Mode Toggle */}
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
          <div className="flex-1 min-w-0">
            <label htmlFor="revision-session" className="sr-only">
              Select session for revision
            </label>
            <select
              id="revision-session"
              value={activeSession.id}
              onChange={(e) => handleSessionChange(e.target.value)}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-sm font-semibold text-[#172554] cursor-pointer"
            >
              {sharedSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.shareCode})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:w-52 shrink-0">
            <label htmlFor="revision-student" className="sr-only">
              Active demo learner
            </label>
            <select
              id="revision-student"
              value={activeStudentId}
              onChange={(e) => handleStudentChange(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-xs font-semibold text-[#172554] cursor-pointer"
            >
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  Learner: {st.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div
          role="group"
          aria-label="Revision mode"
          className="grid grid-cols-3 lg:inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0FDF4] border border-[#D7E5DD] shrink-0"
        >
          <button
            type="button"
            onClick={() => setMode('revise')}
            aria-pressed={mode === 'revise'}
            className={`min-h-[36px] px-2 sm:px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-center ${
              mode === 'revise'
                ? 'bg-white text-[#172554] shadow-xs'
                : 'text-[#475569] hover:text-[#172554]'
            }`}
          >
            <span className="sm:hidden">Revise</span>
            <span className="hidden sm:inline">Revise This Session</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('flashcards')}
            aria-pressed={mode === 'flashcards'}
            className={`min-h-[36px] px-2 sm:px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-center ${
              mode === 'flashcards'
                ? 'bg-white text-[#172554] shadow-xs'
                : 'text-[#475569] hover:text-[#172554]'
            }`}
          >
            Flashcards
          </button>
          <button
            type="button"
            onClick={() => setMode('quiz')}
            aria-pressed={mode === 'quiz'}
            className={`min-h-[36px] px-2 sm:px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-center ${
              mode === 'quiz'
                ? 'bg-white text-[#172554] shadow-xs'
                : 'text-[#475569] hover:text-[#172554]'
            }`}
          >
            <span className="sm:hidden">Quiz</span>
            <span className="hidden sm:inline">Session Quiz</span>
          </button>
        </div>
      </div>

      {/* Mode Body */}
      {mode === 'revise' ? (
        <ReviseThisSession
          session={activeSession}
          studentName={activeStudent.name}
          revisionProgress={activeSessionRevision}
          masteredFlashcardIds={progress.masteredFlashcardIds}
          onRecordAttempt={onRecordAdaptiveAttempt}
          onOpenPerspective={onOpenPerspective}
          onOpenFlashcards={() => setMode('flashcards')}
        />
      ) : mode === 'flashcards' ? (
        <div className="max-w-2xl mx-auto space-y-5">
          {currentCard ? (
            <>
              <div className="flex items-center justify-between text-xs text-[#475569]">
                <span className="tabular-nums">
                  Card {safeCardIndex + 1} of {cards.length} · {currentCard.category}
                </span>
                {currentCardMastered && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0F766E]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mastered
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFlipped((prev) => !prev)}
                aria-label={flipped ? 'Show question side' : 'Reveal answer'}
                className="w-full min-h-[240px] rounded-2xl bg-white border border-[#D7E5DD] p-8 flex flex-col items-center justify-center text-center gap-4 hover:border-[#0F766E]/50 transition-colors cursor-pointer"
              >
                <p className="text-xs font-semibold text-[#0F766E]">
                  {flipped ? 'Answer · Tap to flip back' : 'Question · Tap to reveal answer'}
                </p>
                <p className="text-lg md:text-xl font-semibold text-[#172554] leading-snug max-w-xl">
                  {flipped ? currentCard.back : currentCard.front}
                </p>
                <span className="text-xs text-[#64748B]">
                  From approved session material · Demo card
                </span>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeCardIndex === 0}
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                    aria-label="Previous flashcard"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#D7E5DD] text-[#172554] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={safeCardIndex >= cards.length - 1}
                    onClick={() => {
                      setCardIndex((i) => Math.min(cards.length - 1, i + 1));
                      setFlipped(false);
                    }}
                    aria-label="Next flashcard"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#D7E5DD] text-[#172554] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRateCard('review')}
                    className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-[#F7FCF9] border border-[#D7E5DD] text-xs font-semibold text-[#334155] cursor-pointer"
                  >
                    Review again
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard('mastered')}
                    className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-xs font-semibold cursor-pointer"
                  >
                    I know this
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl bg-white border border-[#D7E5DD] p-8 text-center text-sm text-[#475569]">
              No flashcards available for this session.
            </div>
          )}
        </div>
      ) : (
        <div className="max-w-2xl mx-auto space-y-5">
          {quizSubmitted && (
            <div className="rounded-2xl bg-[#E6F6F4] border border-[#0F766E]/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0F766E]">
                  Quiz result saved for {activeStudent.name} (Demo)
                </p>
                <p className="mt-1 text-xl font-bold text-[#172554] tabular-nums">
                  {quizResult.correct} / {quizResult.total} correct ({quizResult.percent}%)
                </p>
                <p className="mt-1 text-xs text-[#475569]">
                  Attempts now update your weak-topic detection and Recommended Next list.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('revise')}
                  className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  Revise This Session
                </button>
                <button
                  type="button"
                  onClick={handleRetryQuiz}
                  className="min-h-[42px] px-4 rounded-xl bg-white border border-[#D7E5DD] text-xs font-semibold text-[#172554] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry quiz
                </button>
              </div>
            </div>
          )}

          {quizQuestions.map((q, idx) => {
            const chosen = answers[q.id];
            const topicRef = resolveTopicForCategory(activeSession, q.category);
            return (
              <section
                key={q.id}
                className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4"
              >
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#475569]">
                    Question {idx + 1} of {quizQuestions.length} · {q.category} · {topicRef.name}
                  </p>
                  <h3 className="text-base font-semibold text-[#172554]">
                    {q.question}
                  </h3>
                </div>
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = chosen === optIdx;
                    const isCorrect = optIdx === q.correctIndex;
                    let optionStyle =
                      'bg-[#F7FCF9] border-[#D7E5DD] text-[#172554] hover:bg-white';
                    if (quizSubmitted) {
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
                        key={optIdx}
                        type="button"
                        disabled={quizSubmitted}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        aria-pressed={isSelected}
                        className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl border text-left text-sm transition-colors cursor-pointer disabled:cursor-default ${optionStyle}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {quizSubmitted && (
                  <div className="text-xs leading-relaxed text-[#475569] pt-2 border-t border-[#E6F0EA] space-y-1">
                    <p>
                      <span className="font-semibold text-[#172554]">
                        Explanation:
                      </span>{' '}
                      {q.explanation}
                    </p>
                    <p className="text-[11px] text-[#0F766E] font-medium">
                      Approved session topic: {topicRef.name} ({topicRef.sourceSection})
                    </p>
                  </div>
                )}
              </section>
            );
          })}

          {!quizSubmitted && (
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs text-[#475569] tabular-nums">
                {Object.keys(answers).length} of {quizQuestions.length} answered
              </p>
              <button
                type="button"
                disabled={!allAnswered}
                onClick={handleSubmitQuiz}
                className="min-h-[48px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] disabled:opacity-45 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Check answers
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
