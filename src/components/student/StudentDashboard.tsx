import { ArrowRight, BookOpen, CheckCircle2, ClipboardCheck, KeyRound } from 'lucide-react';
import type { StudentProgressState, TeachingSession } from '../../types';
import { calculateRevisionStats, formatDurationLabel } from '../../utils/workflow';
import { CARDIAC_DIAGRAM_URL, ORTHO_DIAGRAM_URL } from '../../data/demoData';
import { ImageWithFallback } from '../ImageWithFallback';

interface StudentDashboardProps {
  sessions: TeachingSession[];
  progress: StudentProgressState;
  studentName?: string;
  onJoinSession: () => void;
  onOpenSession: (session: TeachingSession) => void;
  onOpenRevision: () => void;
}

export function StudentDashboard({
  sessions,
  progress,
  studentName = 'Alex Okonkwo',
  onJoinSession,
  onOpenSession,
  onOpenRevision,
}: StudentDashboardProps) {
  const sharedSessions = sessions.filter((s) => s.status === 'shared');
  const continueSession =
    sharedSessions.find((s) => s.id === progress.lastViewedSessionId) ??
    sharedSessions[0];
  const stats = calculateRevisionStats(
    sessions,
    progress.masteredFlashcardIds,
    progress.quizScores
  );
  const firstName = studentName.split(' ')[0] ?? studentName;

  return (
    <div className="wl-fade-in space-y-8">
      {/* Welcome & Join CTA */}
      <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-xl">
          <p className="text-xs font-medium text-[#0F766E]">
            Medical &amp; Biomedical Engineering Cohort · Fictional Demo
          </p>
          <h2 className="text-2xl md:text-[30px] font-bold tracking-tight text-[#172554] leading-tight text-balance">
            Welcome back, {firstName}
          </h2>
          <p className="text-[15px] leading-relaxed text-[#334155]">
            Explore doctor-approved teaching discussions from both clinical and
            engineering perspectives, then reinforce what you learn with active
            revision.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onJoinSession}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <KeyRound className="h-4 w-4" />
            Join Session
          </button>
          <button
            type="button"
            onClick={onOpenRevision}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#F0FDF4] hover:bg-[#E6F6F4] text-[#172554] border border-[#D7E5DD] text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <ClipboardCheck className="h-4 w-4 text-[#0F766E]" />
            Revision
          </button>
        </div>
      </section>

      {/* Continue Learning + Revision Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Continue Learning */}
        {continueSession && (
          <section className="lg:col-span-7 rounded-2xl bg-white border border-[#D7E5DD] overflow-hidden flex flex-col">
            <div className="h-44 sm:h-48 bg-[#F0FDF4] border-b border-[#E6F0EA]">
              <ImageWithFallback
                src={
                  continueSession.imageUrl ??
                  (continueSession.department === 'Cardiology'
                    ? CARDIAC_DIAGRAM_URL
                    : ORTHO_DIAGRAM_URL)
                }
                alt={continueSession.imageAlt ?? continueSession.title}
                fallbackLabel={continueSession.department}
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#475569]">
                  <span className="font-semibold text-[#0F766E]">
                    Continue learning
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{continueSession.department}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[#172554] tabular-nums">
                    {continueSession.shareCode}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-[#172554] leading-snug">
                  {continueSession.title}
                </h3>
                <p className="text-sm text-[#475569] line-clamp-2">
                  {continueSession.summary}
                </p>
              </div>
              <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#E6F0EA]">
                <span className="text-xs text-[#475569]">
                  Approved by {continueSession.educatorName} ·{' '}
                  {formatDurationLabel(continueSession.durationSeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenSession(continueSession)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#172554] hover:bg-[#0F172A] text-white text-sm font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  Open
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Revision Snapshot */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#D7E5DD] p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#0F766E]">Revision</p>
              <h3 className="text-xl font-bold text-[#172554]">
                Keep concepts fresh
              </h3>
              <p className="text-sm text-[#475569]">
                Practice flashcards and short session quizzes built from approved
                teaching discussions.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#334155]">
                  <span>Flashcards mastered</span>
                  <span className="font-mono tabular-nums text-[#172554]">
                    {stats.masteredFlashcards}/{stats.totalFlashcards}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#E6F6F4] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0F766E] transition-all duration-300"
                    style={{ width: `${stats.masteryPercent}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-3.5">
                  <p className="text-xs text-[#475569]">Quizzes taken</p>
                  <p className="mt-1 text-xl font-bold text-[#172554] tabular-nums">
                    {stats.quizzesCompleted}/{stats.totalSharedSessions}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-3.5">
                  <p className="text-xs text-[#475569]">Average score</p>
                  <p className="mt-1 text-xl font-bold text-[#0F766E] tabular-nums">
                    {stats.quizzesCompleted > 0
                      ? `${stats.averageQuizPercent}%`
                      : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenRevision}
            className="w-full min-h-[46px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            Start Revision
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      </div>

      {/* Recently Shared Learning Sessions */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-[#172554]">
              Recently shared learning sessions
            </h3>
            <p className="text-sm text-[#475569]">
              Doctor-reviewed sessions with Medical and Engineering perspectives.
            </p>
          </div>
          <span className="text-xs font-medium text-[#475569] tabular-nums whitespace-nowrap">
            {sharedSessions.length} available
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sharedSessions.map((session) => {
            const done = progress.completedSessionIds.includes(session.id);
            return (
              <div
                key={session.id}
                className="rounded-2xl bg-white border border-[#D7E5DD] p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                    <span className="truncate">{session.department}</span>
                    <span className="font-mono font-medium text-[#172554] tabular-nums shrink-0">
                      {session.shareCode}
                    </span>
                  </div>
                  <h4 className="text-base font-semibold text-[#172554] leading-snug line-clamp-2">
                    {session.title}
                  </h4>
                  <p className="text-xs text-[#475569] line-clamp-2">
                    {session.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E6F0EA] flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
                    {done ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
                        <span className="text-[#0F766E]">Completed</span>
                      </>
                    ) : (
                      <>
                        <BookOpen className="h-3.5 w-3.5 text-[#475569]" />
                        <span>{formatDurationLabel(session.durationSeconds)}</span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSession(session)}
                    className="min-h-[38px] px-3.5 rounded-lg bg-[#F0FDF4] hover:bg-[#E6F6F4] border border-[#D7E5DD] text-xs font-semibold text-[#172554] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    Study
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
