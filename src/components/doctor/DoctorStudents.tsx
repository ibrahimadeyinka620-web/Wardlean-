import { useState } from 'react';
import { COHORT_STUDENTS } from '../../data/demoData';

export function DoctorStudents() {
  const [trackFilter, setTrackFilter] = useState<
    'All' | 'Medical' | 'Engineering' | 'Dual Track'
  >('All');

  const visibleStudents = COHORT_STUDENTS.filter((student) =>
    trackFilter === 'All' ? true : student.track === trackFilter
  );

  const avgQuiz = Math.round(
    visibleStudents.reduce((sum, s) => sum + s.avgQuizPercent, 0) /
      Math.max(1, visibleStudents.length)
  );

  return (
    <div className="wl-fade-in space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Student cohort</h2>
          <p className="text-sm text-[#475569]">
            Fictional medical and engineering learners reviewing your shared sessions.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter students by track"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#D7E5DD] overflow-x-auto"
        >
          {(['All', 'Medical', 'Engineering', 'Dual Track'] as const).map(
            (track) => (
              <button
                key={track}
                type="button"
                onClick={() => setTrackFilter(track)}
                aria-pressed={trackFilter === track}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  trackFilter === track
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#475569] hover:text-[#172554]'
                }`}
              >
                {track}
              </button>
            )
          )}
        </div>
      </div>

      {/* Cohort Snapshot */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5">
          <p className="text-xs font-medium text-[#475569]">Visible learners</p>
          <p className="mt-2 text-2xl font-bold text-[#172554] tabular-nums">
            {visibleStudents.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5">
          <p className="text-xs font-medium text-[#475569]">Average demo quiz</p>
          <p className="mt-2 text-2xl font-bold text-[#0F766E] tabular-nums">
            {avgQuiz}%
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5">
          <p className="text-xs font-medium text-[#475569]">Total flashcards mastered</p>
          <p className="mt-2 text-2xl font-bold text-[#172554] tabular-nums">
            {visibleStudents.reduce((s, st) => s + st.flashcardsMastered, 0)}
          </p>
        </div>
      </div>

      {/* Student Directory Table */}
      <div className="rounded-2xl bg-white border border-[#D7E5DD] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead>
            <tr className="border-b border-[#E6F0EA] text-xs font-medium text-[#475569]">
              <th className="py-3 px-5">Student</th>
              <th className="py-3 px-4">Track</th>
              <th className="py-3 px-4 text-right">Sessions reviewed</th>
              <th className="py-3 px-4 text-right">Flashcards</th>
              <th className="py-3 px-4 text-right">Quiz avg</th>
              <th className="py-3 px-5 text-right">Last active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6F0EA] text-sm">
            {visibleStudents.map((student) => (
              <tr key={student.id} className="hover:bg-[#F7FCF9] transition-colors">
                <td className="py-3.5 px-5">
                  <p className="font-semibold text-[#172554]">{student.name}</p>
                  <p className="text-xs text-[#475569]">{student.yearLabel}</p>
                </td>
                <td className="py-3.5 px-4 text-[#334155] whitespace-nowrap">
                  {student.track}
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-xs text-[#172554] tabular-nums">
                  {student.sessionsCompleted}/{student.totalSessions}
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-xs text-[#172554] tabular-nums">
                  {student.flashcardsMastered}
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
                  {student.avgQuizPercent}%
                </td>
                <td className="py-3.5 px-5 text-right text-xs text-[#475569] whitespace-nowrap">
                  {student.lastActive}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
