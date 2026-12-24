import { ArrowRight, CheckCircle2, Clock, Mic, Share2 } from 'lucide-react';
import type { TeachingSession } from '../../types';
import { formatDurationLabel } from '../../utils/workflow';
import { WARD_ROUND_HERO_URL } from '../../data/demoData';
import { ImageWithFallback } from '../ImageWithFallback';

interface DoctorDashboardProps {
  sessions: TeachingSession[];
  onStartSession: () => void;
  onReviewSession: (session: TeachingSession) => void;
  onShareSession: (session: TeachingSession) => void;
  onViewAllSessions: () => void;
}

export function DoctorDashboard({
  sessions,
  onStartSession,
  onReviewSession,
  onShareSession,
  onViewAllSessions,
}: DoctorDashboardProps) {
  const awaitingReview = sessions.filter((s) => s.status === 'awaiting_review');
  const recentlyShared = sessions.filter((s) => s.status === 'shared');
  const totalLearners = recentlyShared.reduce(
    (sum, s) => sum + s.learnersReached,
    0
  );

  return (
    <div className="wl-fade-in space-y-8">
      {/* Welcome Hero Card */}
      <section className="rounded-2xl bg-white border border-[#D7E5DD] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#0F766E]">
              Orthopaedics &amp; Interdisciplinary Teaching · Fictional Demo
            </p>
            <h2 className="text-2xl md:text-[32px] font-bold tracking-tight text-[#172554] leading-tight text-balance">
              Good afternoon, Dr. Patel
            </h2>
            <p className="text-[15px] leading-relaxed text-[#334155] max-w-xl">
              Turn clinical teaching discussions into structured, doctor-reviewed
              learning guides for both medical and engineering students—without extra
              admin work.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartSession}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Mic className="h-4 w-4 shrink-0" />
              Start Teaching Session
            </button>
            {awaitingReview.length > 0 && (
              <button
                type="button"
                onClick={() => onReviewSession(awaitingReview[0])}
                className="min-h-[48px] px-5 py-3 rounded-xl bg-[#F0FDF4] hover:bg-[#E6F6F4] text-[#172554] border border-[#D7E5DD] text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                Review Draft
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            )}
          </div>
        </div>
        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-0 border-t lg:border-t-0 lg:border-l border-[#E6F0EA] bg-[#F0FDF4]">
          <ImageWithFallback
            src={WARD_ROUND_HERO_URL}
            alt="Senior physician and trainee conducting a bedside hospital ward round while reviewing a chart near an X-ray lightbox"
            fallbackLabel="Clinical Teaching Companion"
            className="w-full h-full object-cover object-center"
          />
        </div>
      </section>

      {/* Quiet Metric Strip */}
      <section
        aria-label="Teaching summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5">
          <p className="text-xs font-medium text-[#475569]">Awaiting review</p>
          <p className="mt-2 text-2xl font-bold text-[#172554] tabular-nums">
            {awaitingReview.length}
          </p>
          <p className="mt-1 text-xs text-[#475569]">Needs approval</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5">
          <p className="text-xs font-medium text-[#475569]">Shared sessions</p>
          <p className="mt-2 text-2xl font-bold text-[#172554] tabular-nums">
            {recentlyShared.length}
          </p>
          <p className="mt-1 text-xs text-[#475569]">Approved guides</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5">
          <p className="text-xs font-medium text-[#475569]">Learners reached</p>
          <p className="mt-2 text-2xl font-bold text-[#172554] tabular-nums">
            {totalLearners}
          </p>
          <p className="mt-1 text-xs text-[#475569]">Demo enrollments</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5">
          <p className="text-xs font-medium text-[#475569]">Core workflow</p>
          <p className="mt-2 text-base font-semibold text-[#0F766E] leading-snug">
            Teach → Review → Share
          </p>
          <p className="mt-1 text-xs text-[#475569]">Doctor-approved</p>
        </div>
      </section>

      {/* Sessions Awaiting Review */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-[#172554]">
              Sessions awaiting review
            </h3>
            <p className="text-sm text-[#475569]">
              Students only see material after you verify and approve it.
            </p>
          </div>
          <span className="text-xs font-medium text-[#475569] tabular-nums whitespace-nowrap">
            {awaitingReview.length} pending
          </span>
        </div>

        {awaitingReview.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#172554]">
                All teaching sessions are reviewed
              </p>
              <p className="mt-1 text-sm text-[#475569]">
                Start a new demo session to generate organized material for review.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartSession}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D645D] transition-colors cursor-pointer whitespace-nowrap"
            >
              Start Teaching Session
            </button>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-[#D7E5DD] divide-y divide-[#E6F0EA]">
            {awaitingReview.map((session) => (
              <div
                key={session.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#475569]">
                    <span className="font-medium text-[#B45309] inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Awaiting Review
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{session.department}</span>
                    <span aria-hidden="true">·</span>
                    <span>{session.audience}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatDurationLabel(session.durationSeconds)}
                    </span>
                  </div>
                  <h4 className="text-base font-semibold text-[#172554] truncate">
                    {session.title}
                  </h4>
                  <p className="text-sm text-[#475569] line-clamp-1">
                    {session.summary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onReviewSession(session)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Review &amp; Approve
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recently Shared Sessions */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-[#172554]">
              Recently shared sessions
            </h3>
            <p className="text-sm text-[#475569]">
              Approved demo sessions available to students via share codes.
            </p>
          </div>
          <button
            type="button"
            onClick={onViewAllSessions}
            className="text-sm font-semibold text-[#0F766E] hover:text-[#0D645D] transition-colors cursor-pointer whitespace-nowrap"
          >
            View all
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {recentlyShared.slice(0, 3).map((session) => (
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
                <p className="text-xs text-[#475569]">
                  {session.audience} · {formatDurationLabel(session.durationSeconds)} ·{' '}
                  <span className="tabular-nums">{session.learnersReached}</span> learners
                </p>
              </div>
              <div className="pt-3 border-t border-[#E6F0EA] flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approved
                </span>
                <button
                  type="button"
                  onClick={() => onShareSession(session)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#172554] bg-[#F0FDF4] hover:bg-[#E6F6F4] border border-[#D7E5DD] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share Code
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Session History Table */}
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-[#172554]">Session history</h3>
        <div className="rounded-2xl bg-white border border-[#D7E5DD] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#E6F0EA] text-xs font-medium text-[#475569]">
                <th className="py-3 px-5">Session</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Duration</th>
                <th className="py-3 px-4 text-right">Code</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6F0EA] text-sm">
              {sessions.map((session) => (
                <tr key={session.id} className="hover:bg-[#F7FCF9] transition-colors">
                  <td className="py-3.5 px-5 font-medium text-[#172554] max-w-[260px] truncate">
                    {session.title}
                  </td>
                  <td className="py-3.5 px-4 text-[#475569] whitespace-nowrap">
                    {session.department}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {session.status === 'shared' ? (
                      <span className="text-xs font-medium text-[#0F766E]">
                        Shared
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-[#B45309]">
                        Awaiting Review
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right text-[#475569] tabular-nums whitespace-nowrap">
                    {formatDurationLabel(session.durationSeconds)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-[#172554] tabular-nums whitespace-nowrap">
                    {session.shareCode ?? '—'}
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    {session.status === 'awaiting_review' ? (
                      <button
                        type="button"
                        onClick={() => onReviewSession(session)}
                        className="text-xs font-semibold text-[#0F766E] hover:text-[#0D645D] cursor-pointer"
                      >
                        Review
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onShareSession(session)}
                        className="text-xs font-semibold text-[#172554] hover:text-[#0F766E] cursor-pointer"
                      >
                        View code
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
