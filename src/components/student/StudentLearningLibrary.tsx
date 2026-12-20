import { useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, Search } from 'lucide-react';
import type { TeachingSession } from '../../types';
import { DEPARTMENTS } from '../../data/demoData';
import { filterSessions, formatDurationLabel } from '../../utils/workflow';

interface StudentLearningLibraryProps {
  sessions: TeachingSession[];
  completedSessionIds: string[];
  onJoinSession: () => void;
  onOpenSession: (session: TeachingSession) => void;
}

export function StudentLearningLibrary({
  sessions,
  completedSessionIds,
  onJoinSession,
  onOpenSession,
}: StudentLearningLibraryProps) {
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('All');

  const shared = filterSessions(sessions, {
    query,
    department,
    status: 'shared',
  });

  return (
    <div className="wl-fade-in space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Learning library</h2>
          <p className="text-sm text-[#475569]">
            All doctor-approved sessions ready for interdisciplinary study.
          </p>
        </div>
        <button
          type="button"
          onClick={onJoinSession}
          className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <KeyRound className="h-4 w-4" />
          Join with code
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search approved sessions..."
            aria-label="Search learning sessions"
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-sm text-[#172554] placeholder:text-[#64748B] focus:bg-white focus:border-[#0F766E]"
          />
        </div>
        <select
          aria-label="Filter library by department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="min-h-[42px] px-3 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-xs font-semibold text-[#172554] cursor-pointer"
        >
          <option value="All">All departments</option>
          {DEPARTMENTS.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
      </div>

      {shared.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#172554]">
            No approved sessions match your search
          </p>
          <p className="text-xs text-[#475569]">
            Try another keyword or clear the department filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shared.map((session) => {
            const done = completedSessionIds.includes(session.id);
            return (
              <div
                key={session.id}
                className="rounded-2xl bg-white border border-[#D7E5DD] p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                    <span>
                      {session.department} · {formatDurationLabel(session.durationSeconds)}
                    </span>
                    <span className="font-mono font-semibold text-[#172554] tabular-nums">
                      {session.shareCode}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#172554] leading-snug">
                    {session.title}
                  </h3>
                  <p className="text-sm text-[#475569] line-clamp-2">
                    {session.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E6F0EA] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    {done ? (
                      <span className="inline-flex items-center gap-1 font-medium text-[#0F766E]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Reviewed
                      </span>
                    ) : (
                      <span className="text-[#475569]">
                        {session.audience}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenSession(session)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#172554] hover:bg-[#0F172A] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    Open session
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
