import { useState } from 'react';
import { ArrowRight, Mic, Search, Share2 } from 'lucide-react';
import type { SessionStatus, TeachingSession } from '../../types';
import { DEPARTMENTS } from '../../data/demoData';
import { filterSessions, formatDurationLabel } from '../../utils/workflow';

interface DoctorSessionsProps {
  sessions: TeachingSession[];
  onStartSession: () => void;
  onReviewSession: (session: TeachingSession) => void;
  onShareSession: (session: TeachingSession) => void;
}

export function DoctorSessions({
  sessions,
  onStartSession,
  onReviewSession,
  onShareSession,
}: DoctorSessionsProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SessionStatus | 'all'>('all');
  const [department, setDepartment] = useState('All');

  const filtered = filterSessions(sessions, {
    query,
    status: statusFilter,
    department,
  });

  return (
    <div className="wl-fade-in space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Teaching sessions</h2>
          <p className="text-sm text-[#475569]">
            Manage drafts awaiting review and approved guides shared with students.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartSession}
          className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Mic className="h-4 w-4" />
          Start Teaching Session
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by topic, department, or code..."
            aria-label="Search teaching sessions"
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-sm text-[#172554] placeholder:text-[#64748B] focus:bg-white focus:border-[#0F766E]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter sessions by status"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0FDF4] border border-[#D7E5DD]"
          >
            {(
              [
                ['all', 'All'],
                ['awaiting_review', 'Awaiting Review'],
                ['shared', 'Shared'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatusFilter(value)}
                aria-pressed={statusFilter === value}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === value
                    ? 'bg-white text-[#172554] shadow-xs'
                    : 'text-[#475569] hover:text-[#172554]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            aria-label="Filter by department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="min-h-[42px] px-3 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-xs font-semibold text-[#172554] cursor-pointer"
          >
            <option value="All">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#172554]">
            No sessions match your filters
          </p>
          <p className="text-xs text-[#475569]">
            Clear your search term or choose another department.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-[#D7E5DD] divide-y divide-[#E6F0EA]">
          {filtered.map((session) => (
            <div
              key={session.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#475569]">
                  <span
                    className={`font-semibold ${
                      session.status === 'shared'
                        ? 'text-[#0F766E]'
                        : 'text-[#B45309]'
                    }`}
                  >
                    {session.status === 'shared' ? 'Shared' : 'Awaiting Review'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{session.department}</span>
                  <span aria-hidden="true">·</span>
                  <span>{session.audience}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatDurationLabel(session.durationSeconds)}
                  </span>
                  {session.shareCode && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#172554] tabular-nums">
                        {session.shareCode}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="text-base font-semibold text-[#172554] truncate">
                  {session.title}
                </h3>
                <p className="text-sm text-[#475569] line-clamp-1">
                  {session.summary}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onReviewSession(session)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#F0FDF4] hover:bg-[#E6F6F4] border border-[#D7E5DD] text-xs font-semibold text-[#172554] transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {session.status === 'awaiting_review' ? 'Review' : 'Edit'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                {session.status === 'shared' && (
                  <button
                    type="button"
                    onClick={() => onShareSession(session)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Code
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
