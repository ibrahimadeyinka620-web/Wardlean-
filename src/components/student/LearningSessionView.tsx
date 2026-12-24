import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  MessageSquareText,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import type {
  AssistantMessage,
  LearningSectionTab,
  PerspectiveMode,
  SessionRevisionProgress,
  TeachingSession,
} from '../../types';
import { formatDurationLabel } from '../../utils/workflow';
import { getSessionProgressSummary } from '../../utils/revisionEngine';
import { ImageWithFallback } from '../ImageWithFallback';
import { SessionAssistantPanel } from './SessionAssistantPanel';

interface LearningSessionViewProps {
  session: TeachingSession;
  preferredPerspective: PerspectiveMode;
  onChangePerspective: (mode: PerspectiveMode) => void;
  isCompleted: boolean;
  onMarkCompleted: (sessionId: string) => void;
  assistantMessages: AssistantMessage[];
  onAppendAssistantMessages: (sessionId: string, messages: AssistantMessage[]) => void;
  onClearAssistantMessages: (sessionId: string) => void;
  revisionProgress?: SessionRevisionProgress;
  onBack: () => void;
  onGoToRevision: (sessionId: string) => void;
}

const SECTION_TABS: { id: LearningSectionTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'notes', label: 'Teaching Notes' },
  { id: 'concepts', label: 'Key Concepts' },
  { id: 'terminology', label: 'Terminology' },
  { id: 'questions', label: 'Questions' },
];

export function LearningSessionView({
  session,
  preferredPerspective,
  onChangePerspective,
  isCompleted,
  onMarkCompleted,
  assistantMessages,
  onAppendAssistantMessages,
  onClearAssistantMessages,
  revisionProgress,
  onBack,
  onGoToRevision,
}: LearningSessionViewProps) {
  const [activeTab, setActiveTab] = useState<LearningSectionTab>('overview');
  const [mobileAssistantOpen, setMobileAssistantOpen] = useState(false);
  const revisionSummary = getSessionProgressSummary(session, revisionProgress);

  const visibleTerminology = session.terminology.filter((item) => {
    if (preferredPerspective === 'common') return true;
    return item.lens === 'common' || item.lens === preferredPerspective;
  });

  const activePerspectiveBlock =
    preferredPerspective === 'medical'
      ? session.medicalPerspective
      : preferredPerspective === 'engineering'
        ? session.engineeringPerspective
        : null;

  const isSectionRemoved = (
    key: 'summary' | 'transcript' | 'teachingPoints' | 'terminology' | 'questions'
  ) => session.removedSections.includes(key);

  const assistantPanel = (
    <SessionAssistantPanel
      session={session}
      perspective={preferredPerspective}
      messages={assistantMessages}
      onAppendMessages={onAppendAssistantMessages}
      onClearMessages={onClearAssistantMessages}
    />
  );

  return (
    <div className="wl-fade-in space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#334155] hover:text-[#172554] transition-colors cursor-pointer min-h-[40px]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Learning
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onMarkCompleted(session.id)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap border ${
              isCompleted
                ? 'bg-[#E6F6F4] text-[#0F766E] border-[#0F766E]/30'
                : 'bg-white text-[#172554] border-[#D7E5DD] hover:bg-[#F7FCF9]'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isCompleted ? 'Marked Reviewed' : 'Mark Complete'}
          </button>
          <button
            type="button"
            onClick={() => onGoToRevision(session.id)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#172554] hover:bg-[#0F172A] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            Practice Revision
          </button>
        </div>
      </div>

      {/* Hero Session Header */}
      <header className="rounded-2xl bg-white border border-[#D7E5DD] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div
          className={`${
            session.imageUrl ? 'lg:col-span-8' : 'lg:col-span-12'
          } p-6 md:p-7 space-y-4`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475569]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#0F766E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Doctor-approved core content
            </span>
            <span aria-hidden="true">·</span>
            <span>{session.department}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDurationLabel(session.durationSeconds)}</span>
            {session.shareCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#172554] tabular-nums">
                  {session.shareCode}
                </span>
              </>
            )}
          </div>
          <h2 className="text-2xl md:text-[28px] font-bold tracking-tight text-[#172554] leading-tight text-balance">
            {session.title}
          </h2>
          <p className="text-xs text-[#475569]">
            Reviewed by{' '}
            <span className="font-semibold text-[#172554]">
              {session.educatorName}
            </span>{' '}
            · {session.educatorRole} · {session.audience}
          </p>

          {/* Learning Perspective Switcher */}
          <div className="pt-2 space-y-2">
            <p className="text-xs font-medium text-[#334155]">
              Choose learning perspective
            </p>
            <div
              role="group"
              aria-label="Switch learning perspective"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F0FDF4] border border-[#D7E5DD]"
            >
              <button
                type="button"
                onClick={() => onChangePerspective('common')}
                aria-pressed={preferredPerspective === 'common'}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  preferredPerspective === 'common'
                    ? 'bg-white text-[#172554] shadow-xs'
                    : 'text-[#475569] hover:text-[#172554]'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Common Foundation
              </button>
              <button
                type="button"
                onClick={() => onChangePerspective('medical')}
                aria-pressed={preferredPerspective === 'medical'}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  preferredPerspective === 'medical'
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#172554]'
                }`}
              >
                <Stethoscope className="h-3.5 w-3.5" />
                Medical Perspective
              </button>
              <button
                type="button"
                onClick={() => onChangePerspective('engineering')}
                aria-pressed={preferredPerspective === 'engineering'}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  preferredPerspective === 'engineering'
                    ? 'bg-[#172554] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#172554]'
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                Engineering Perspective
              </button>
            </div>
          </div>
        </div>

        {session.imageUrl && (
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#E6F0EA] bg-[#F0FDF4] min-h-[180px]">
            <ImageWithFallback
              src={session.imageUrl}
              alt={session.imageAlt ?? session.title}
              fallbackLabel={session.department}
              className="w-full h-full object-cover object-center"
            />
          </div>
        )}
      </header>

      {/* Main Split: Content + AI Assistant */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Organized Session Content */}
        <div className="lg:col-span-8 space-y-5">
          {/* Mobile Assistant Toggle */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileAssistantOpen((prev) => !prev)}
              aria-expanded={mobileAssistantOpen}
              className="w-full min-h-[46px] px-4 rounded-xl bg-white border border-[#D7E5DD] text-sm font-semibold text-[#172554] flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-[#0F766E]" />
                AI Learning Assistant (Gemini)
              </span>
              <span className="text-xs text-[#0F766E]">
                {mobileAssistantOpen ? 'Hide' : 'Open'}
              </span>
            </button>
            {mobileAssistantOpen && <div className="mt-3">{assistantPanel}</div>}
          </div>

          {/* Section Tabs */}
          <div
            role="tablist"
            aria-label="Session learning sections"
            className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#D7E5DD] overflow-x-auto"
          >
            {SECTION_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#E6F6F4] text-[#0F766E]'
                      : 'text-[#475569] hover:text-[#172554]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content */}
          <div role="tabpanel" className="space-y-4">
            {activeTab === 'overview' && (
              <>
                {/* Active Perspective Highlight Card — shown first for immediate visual feedback */}
                {activePerspectiveBlock && (
                  <section className="rounded-2xl bg-white border border-[#0F766E]/30 p-6 space-y-4">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#0F766E]">
                        {activePerspectiveBlock.focusLabel} · Selected view
                      </p>
                      <h3 className="text-lg font-bold text-[#172554]">
                        {activePerspectiveBlock.title}
                      </h3>
                      <p className="text-sm text-[#475569]">
                        {activePerspectiveBlock.summary}
                      </p>
                    </div>
                    <ul className="space-y-2.5">
                      {activePerspectiveBlock.principles.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-[#172554]"
                        >
                          <CheckCircle2 className="h-4 w-4 text-[#0F766E] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    {/* Clearly separated AI-generated note */}
                    <div className="rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] p-4 space-y-1">
                      <p className="text-xs font-semibold text-[#172554]">
                        Additional AI-generated explanation (separate from doctor-approved notes)
                      </p>
                      <p className="text-xs leading-relaxed text-[#475569]">
                        {activePerspectiveBlock.aiNote}
                      </p>
                    </div>
                  </section>
                )}

                {!isSectionRemoved('summary') && (
                  <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#172554]">
                        Doctor-approved summary
                      </h3>
                      <span className="text-xs font-medium text-[#0F766E]">
                        Approved by {session.educatorName}
                      </span>
                    </div>
                    <p className="text-[15px] leading-relaxed text-[#334155]">
                      {session.summary}
                    </p>
                  </section>
                )}

                {/* Common Foundational Content */}
                <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-3">
                  <h3 className="text-base font-bold text-[#172554]">
                    Common foundation (Medical &amp; Engineering)
                  </h3>
                  <p className="text-sm leading-relaxed text-[#334155]">
                    {session.commonFoundation.overview}
                  </p>
                  <ul className="space-y-2 pt-1">
                    {session.commonFoundation.keyConcepts.map((concept, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm text-[#172554]"
                      >
                        <span className="font-mono text-xs text-[#0F766E] mt-0.5 tabular-nums">
                          {idx + 1}.
                        </span>
                        <span>{concept}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Dual Perspective Previews in Common mode */}
                {!activePerspectiveBlock && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <section className="rounded-2xl bg-white border border-[#D7E5DD] p-5 space-y-3">
                      <p className="text-xs font-semibold text-[#0F766E]">
                        Medical Perspective
                      </p>
                      <h4 className="text-base font-bold text-[#172554]">
                        {session.medicalPerspective.title}
                      </h4>
                      <ul className="space-y-2 text-xs text-[#334155] leading-relaxed">
                        {session.medicalPerspective.principles.slice(0, 2).map((p, i) => (
                          <li key={i}>• {p}</li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => onChangePerspective('medical')}
                        className="text-xs font-semibold text-[#0F766E] hover:text-[#0D645D] cursor-pointer"
                      >
                        Focus medical lens
                      </button>
                    </section>
                    <section className="rounded-2xl bg-white border border-[#D7E5DD] p-5 space-y-3">
                      <p className="text-xs font-semibold text-[#172554]">
                        Engineering Perspective
                      </p>
                      <h4 className="text-base font-bold text-[#172554]">
                        {session.engineeringPerspective.title}
                      </h4>
                      <ul className="space-y-2 text-xs text-[#334155] leading-relaxed">
                        {session.engineeringPerspective.principles.slice(0, 2).map((p, i) => (
                          <li key={i}>• {p}</li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => onChangePerspective('engineering')}
                        className="text-xs font-semibold text-[#172554] hover:text-[#0F766E] cursor-pointer"
                      >
                        Focus engineering lens
                      </button>
                    </section>
                  </div>
                )}

                {/* Compact Revise This Session Entry Card */}
                <section className="rounded-2xl bg-white border border-[#D7E5DD] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#0F766E]">
                      Revise This Session
                    </p>
                    <h3 className="text-base font-bold text-[#172554]">
                      Turn this round into lasting retention
                    </h3>
                    <p className="text-xs text-[#475569] tabular-nums">
                      {revisionSummary.topicsMastered}/{revisionSummary.totalTopics} topics mastered ·{' '}
                      {revisionSummary.topicsPracticed}/{revisionSummary.totalTopics} practiced ·{' '}
                      {revisionSummary.quizAttempts} quiz attempt{revisionSummary.quizAttempts === 1 ? '' : 's'}
                      {revisionSummary.topicsToStrengthen > 0
                        ? ` · ${revisionSummary.topicsToStrengthen} to strengthen`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onGoToRevision(session.id)}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    Revise This Session
                  </button>
                </section>
              </>
            )}

            {activeTab === 'notes' && (
              <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#172554]">
                    Approved teaching notes &amp; transcript
                  </h3>
                  <span className="text-xs text-[#475569]">
                    {session.audioSourceType === 'microphone' ||
                    session.audioSourceType === 'upload'
                      ? 'Doctor-approved transcript'
                      : 'Simulated demo discussion'}
                  </span>
                </div>
                {isSectionRemoved('transcript') || session.transcript.length === 0 ? (
                  <p className="text-sm text-[#475569]">
                    Transcript notes were omitted by the educator during review.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E6F0EA]">
                    {session.transcript.map((line) => (
                      <div
                        key={line.id}
                        className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4"
                      >
                        <div className="sm:w-40 shrink-0 text-xs">
                          <p className="font-semibold text-[#172554]">
                            {line.speaker}
                          </p>
                          <p className="font-mono text-[#64748B] tabular-nums">
                            {line.timestamp}
                          </p>
                        </div>
                        <p className="text-sm leading-relaxed text-[#334155]">
                          {line.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'concepts' && (
              <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#172554]">
                    Key teaching points
                  </h3>
                  <span className="text-xs font-medium text-[#0F766E]">
                    Doctor-approved
                  </span>
                </div>
                {isSectionRemoved('teachingPoints') ||
                session.teachingPoints.length === 0 ? (
                  <p className="text-sm text-[#475569]">
                    No separate teaching points were included in this session.
                  </p>
                ) : (
                  <ol className="space-y-3">
                    {session.teachingPoints.map((point, idx) => (
                      <li
                        key={idx}
                        className="p-4 rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] flex items-start gap-3 text-sm text-[#172554] leading-relaxed"
                      >
                        <span className="font-mono text-xs font-semibold text-[#0F766E] mt-0.5 tabular-nums">
                          0{idx + 1}
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}

            {activeTab === 'terminology' && (
              <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#172554]">
                    Key terminology
                  </h3>
                  <span className="text-xs text-[#475569]">
                    Filtered by:{' '}
                    <span className="font-semibold text-[#172554] capitalize">
                      {preferredPerspective}
                    </span>
                  </span>
                </div>
                {isSectionRemoved('terminology') ||
                visibleTerminology.length === 0 ? (
                  <p className="text-sm text-[#475569]">
                    No terminology entries are listed for this lens. Switch to
                    Common Foundation to view all shared terms.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E6F0EA]">
                    {visibleTerminology.map((term) => (
                      <div key={term.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-[#172554]">
                            {term.term}
                          </h4>
                          <span className="text-xs font-medium text-[#0F766E]">
                            {term.lens === 'common'
                              ? 'Common term'
                              : term.lens === 'medical'
                                ? 'Medical lens'
                                : 'Engineering lens'}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed text-[#334155]">
                          {term.definition}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          Session context: {term.context}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'questions' && (
              <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
                <h3 className="text-base font-bold text-[#172554]">
                  Questions discussed in the session
                </h3>
                {isSectionRemoved('questions') || session.questions.length === 0 ? (
                  <p className="text-sm text-[#475569]">
                    No discussion questions were kept for this session.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {session.questions.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-4 space-y-2"
                      >
                        <p className="text-xs font-medium text-[#0F766E]">
                          {item.askedBy}
                        </p>
                        <h4 className="text-sm font-bold text-[#172554]">
                          {item.question}
                        </h4>
                        <p className="text-sm leading-relaxed text-[#334155]">
                          {item.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>

        {/* Right: Desktop AI Learning Assistant */}
        <div className="hidden lg:block lg:col-span-4 sticky top-[88px]">
          {assistantPanel}
        </div>
      </div>
    </div>
  );
}
