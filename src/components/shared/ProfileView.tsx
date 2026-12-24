import { RotateCcw, ShieldCheck } from 'lucide-react';
import type { DemoStudentProfile, PerspectiveMode, UserRole } from '../../types';
import { DOCTOR_AVATAR_URL, STUDENT_AVATAR_URL } from '../../data/demoData';
import { ImageWithFallback } from '../ImageWithFallback';

interface ProfileViewProps {
  role: UserRole;
  preferredPerspective: PerspectiveMode;
  onChangePerspective: (mode: PerspectiveMode) => void;
  onSwitchRole: (role: UserRole) => void;
  onResetDemo: () => void;
  students?: DemoStudentProfile[];
  activeStudentId?: string;
  onSelectStudent?: (studentId: string) => void;
}

const WORKFLOW_STEPS = [
  'Doctor teaches',
  'AI organizes',
  'Doctor reviews',
  'Students understand',
  'Students retain',
];

export function ProfileView({
  role,
  preferredPerspective,
  onChangePerspective,
  onSwitchRole,
  onResetDemo,
  students = [],
  activeStudentId,
  onSelectStudent,
}: ProfileViewProps) {
  const isDoctor = role === 'doctor';
  const activeStudent =
    students.find((s) => s.id === activeStudentId) ?? students[0];

  return (
    <div className="wl-fade-in max-w-2xl mx-auto space-y-6">
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 md:p-8 flex flex-col sm:flex-row sm:items-center gap-5">
        <ImageWithFallback
          src={isDoctor ? DOCTOR_AVATAR_URL : STUDENT_AVATAR_URL}
          alt={isDoctor ? 'Dr. Maya Patel' : activeStudent?.name ?? 'Alex Okonkwo'}
          fallbackLabel={isDoctor ? 'MP' : activeStudent?.avatarInitials ?? 'AO'}
          className="h-20 w-20 rounded-full object-cover object-top border border-[#D7E5DD] shrink-0"
        />
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#0F766E]">
            {isDoctor ? 'Doctor / Educator · Fictional User' : 'Student / Learner · Fictional User'}
          </p>
          <h2 className="text-2xl font-bold text-[#172554]">
            {isDoctor ? 'Dr. Maya Patel' : activeStudent?.name ?? 'Alex Okonkwo'}
          </h2>
          <p className="text-sm text-[#475569]">
            {isDoctor
              ? 'Consultant Orthopaedic Educator · WardLearn Teaching Hospital (Demo)'
              : `${activeStudent?.yearLabel ?? 'Year 4 Medical & Biomedical Engineering'} · ${activeStudent?.track ?? 'Dual Track'} (Demo)`}
          </p>
        </div>
      </div>

      {/* Demo Student Switcher */}
      {!isDoctor && students.length > 1 && onSelectStudent && (
        <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-3">
          <h3 className="text-base font-semibold text-[#172554]">
            Active demo learner
          </h3>
          <p className="text-sm text-[#475569]">
            Revision progress, weak topics, and quiz history are stored separately for each student in this browser.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {students.map((st) => {
              const active = st.id === activeStudent?.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectStudent(st.id)}
                  aria-pressed={active}
                  className={`min-h-[54px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E6F6F4] border-[#0F766E] text-[#172554]'
                      : 'bg-[#F7FCF9] border-[#D7E5DD] text-[#334155]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#172554] truncate">{st.name}</p>
                  <p className="text-[11px] text-[#475569] truncate">{st.track}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Student Perspective Preference */}
      {!isDoctor && (
        <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-3">
          <h3 className="text-base font-semibold text-[#172554]">
            Default learning perspective
          </h3>
          <p className="text-sm text-[#475569]">
            Choose which lens opens first when you join a teaching session.
          </p>
          <div
            role="group"
            aria-label="Default learning perspective"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1"
          >
            {(
              [
                ['common', 'Common Foundation'],
                ['medical', 'Medical Perspective'],
                ['engineering', 'Engineering Perspective'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => onChangePerspective(value)}
                aria-pressed={preferredPerspective === value}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  preferredPerspective === value
                    ? 'bg-[#E6F6F4] border-[#0F766E] text-[#0F766E]'
                    : 'bg-[#F7FCF9] border-[#D7E5DD] text-[#334155]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Core Workflow Summary */}
      <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#0F766E]" />
          <h3 className="text-base font-semibold text-[#172554]">
            WardLearn teaching loop
          </h3>
        </div>
        <ol className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#172554]">
          {WORKFLOW_STEPS.map((step, i) => (
            <li key={step} className="inline-flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-lg bg-[#F0FDF4] border border-[#D7E5DD]">
                {i + 1}. {step}
              </span>
              {i < WORKFLOW_STEPS.length - 1 && (
                <span aria-hidden="true" className="text-[#0F766E]">
                  →
                </span>
              )}
            </li>
          ))}
        </ol>
        <p className="text-xs leading-relaxed text-[#475569]">
          DEMO DATA — NOT FOR REAL PATIENTS. Teaching sessions, audio capture,
          and processing stages use fictional demo content stored locally in
          your browser. The AI Learning Assistant uses Gemini server-side to
          explain approved session material without replacing clinician review.
        </p>
      </section>

      {/* Actions */}
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onSwitchRole(isDoctor ? 'student' : 'doctor')}
          className="min-h-[44px] px-4 rounded-xl bg-[#172554] hover:bg-[#0F172A] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Switch to {isDoctor ? 'Student / Learner' : 'Doctor / Educator'}
        </button>
        <button
          type="button"
          onClick={onResetDemo}
          className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-[#F7FCF9] border border-[#D7E5DD] text-sm font-semibold text-[#334155] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          Reset demo data
        </button>
      </div>
    </div>
  );
}
