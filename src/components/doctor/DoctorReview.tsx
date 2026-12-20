import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { ReviewSectionKey, TeachingSession } from '../../types';
import { formatDurationLabel } from '../../utils/workflow';

interface DoctorReviewProps {
  session: TeachingSession;
  onBack: () => void;
  onSaveDraft: (updated: TeachingSession) => void;
  onApproveAndShare: (updated: TeachingSession) => void;
}

const SECTION_LABELS: Record<ReviewSectionKey, string> = {
  summary: 'Session summary',
  transcript: 'Discussion transcript',
  teachingPoints: 'Key teaching points',
  terminology: 'Medical terminology',
  questions: 'Questions discussed',
};

export function DoctorReview({
  session,
  onBack,
  onSaveDraft,
  onApproveAndShare,
}: DoctorReviewProps) {
  const [draft, setDraft] = useState<TeachingSession>(() => structuredClone(session));
  const [newPoint, setNewPoint] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const isRemoved = (key: ReviewSectionKey) => draft.removedSections.includes(key);

  const toggleRemoveSection = (key: ReviewSectionKey) => {
    setDraft((prev) => ({
      ...prev,
      removedSections: prev.removedSections.includes(key)
        ? prev.removedSections.filter((k) => k !== key)
        : [...prev.removedSections, key],
    }));
  };

  const handleSave = () => {
    onSaveDraft(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleAddTeachingPoint = () => {
    const text = newPoint.trim();
    if (!text) return;
    setDraft((prev) => ({
      ...prev,
      teachingPoints: [...prev.teachingPoints, text],
    }));
    setNewPoint('');
  };

  return (
    <div className="wl-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#334155] hover:text-[#172554] transition-colors cursor-pointer min-h-[40px]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </button>

        <span className="text-xs font-medium text-[#B45309]">
          Awaiting Doctor Approval · Demo Content
        </span>
      </div>

      {/* Title & Metadata Card */}
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-2">
            <label
              htmlFor="review-title"
              className="block text-xs font-medium text-[#475569]"
            >
              Session title
            </label>
            <input
              id="review-title"
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="w-full text-xl font-bold text-[#172554] bg-[#F7FCF9] border border-[#D7E5DD] rounded-xl px-3.5 py-2.5 focus:bg-white focus:border-[#0F766E]"
            />
            <p className="text-xs text-[#475569]">
              {draft.department} · {draft.audience} ·{' '}
              <span className="tabular-nums">
                {formatDurationLabel(draft.durationSeconds)}
              </span>{' '}
              · Review and edit before students can access this session
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-[#F7FCF9] border border-[#D7E5DD] text-sm font-semibold text-[#172554] transition-colors cursor-pointer whitespace-nowrap"
            >
              {savedNotice ? 'Draft Saved' : 'Save Draft'}
            </button>
            <button
              type="button"
              onClick={() => onApproveAndShare(draft)}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve &amp; Share
            </button>
          </div>
        </div>

        {/* Removed Sections Restore Strip */}
        {draft.removedSections.length > 0 && (
          <div className="pt-3 border-t border-[#E6F0EA] flex flex-wrap items-center gap-2 text-xs text-[#475569]">
            <span>Removed sections:</span>
            {draft.removedSections.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => toggleRemoveSection(key)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F0FDF4] border border-[#D7E5DD] text-[#0F766E] font-medium hover:bg-[#E6F6F4] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Restore {SECTION_LABELS[key]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Section 1: Summary */}
      {!isRemoved('summary') && (
        <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#172554]">
                Session summary
              </h3>
              <p className="text-xs text-[#475569]">
                Shown as the doctor-reviewed overview for students.
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleRemoveSection('summary')}
              aria-label="Remove session summary section"
              className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#475569] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove section
            </button>
          </div>
          <textarea
            aria-label="Editable session summary"
            rows={4}
            value={draft.summary}
            onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
            className="w-full rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] p-3.5 text-sm leading-relaxed text-[#172554] focus:bg-white focus:border-[#0F766E]"
          />
        </section>
      )}

      {/* Section 2: Key Teaching Points */}
      {!isRemoved('teachingPoints') && (
        <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#172554]">
                Key teaching points
              </h3>
              <p className="text-xs text-[#475569]">
                Edit, delete, or add concise takeaways students should remember.
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleRemoveSection('teachingPoints')}
              aria-label="Remove key teaching points section"
              className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#475569] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove section
            </button>
          </div>
          <div className="space-y-2.5">
            {draft.teachingPoints.map((point, idx) => (
              <div key={idx} className="flex items-start gap-2.5">
                <span className="mt-2.5 font-mono text-xs text-[#0F766E] w-5 shrink-0 tabular-nums">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  aria-label={`Teaching point ${idx + 1}`}
                  value={point}
                  onChange={(e) => {
                    const updated = [...draft.teachingPoints];
                    updated[idx] = e.target.value;
                    setDraft({ ...draft, teachingPoints: updated });
                  }}
                  className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-sm text-[#172554] focus:bg-white focus:border-[#0F766E]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      teachingPoints: draft.teachingPoints.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label={`Delete teaching point ${idx + 1}`}
                  className="min-h-[42px] min-w-[42px] rounded-xl text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={newPoint}
              onChange={(e) => setNewPoint(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTeachingPoint();
                }
              }}
              placeholder="Add another teaching point..."
              className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-white border border-[#D7E5DD] text-sm text-[#172554] placeholder:text-[#64748B] focus:border-[#0F766E]"
            />
            <button
              type="button"
              onClick={handleAddTeachingPoint}
              className="min-h-[42px] px-4 rounded-xl bg-[#F0FDF4] hover:bg-[#E6F6F4] border border-[#D7E5DD] text-sm font-semibold text-[#0F766E] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>
        </section>
      )}

      {/* Section 3: Medical Terminology */}
      {!isRemoved('terminology') && (
        <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#172554]">
                Medical terminology
              </h3>
              <p className="text-xs text-[#475569]">
                Shared definitions across medical and engineering tracks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleRemoveSection('terminology')}
              aria-label="Remove medical terminology section"
              className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#475569] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove section
            </button>
          </div>
          <div className="space-y-3">
            {draft.terminology.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    aria-label={`Term ${idx + 1} name`}
                    value={item.term}
                    onChange={(e) => {
                      const updated = [...draft.terminology];
                      updated[idx] = { ...item, term: e.target.value };
                      setDraft({ ...draft, terminology: updated });
                    }}
                    className="flex-1 bg-white border border-[#D7E5DD] rounded-lg px-3 py-1.5 text-sm font-semibold text-[#172554]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        terminology: draft.terminology.filter((t) => t.id !== item.id),
                      })
                    }
                    aria-label={`Remove term ${item.term}`}
                    className="min-h-[36px] min-w-[36px] rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  aria-label={`Term ${idx + 1} definition`}
                  value={item.definition}
                  onChange={(e) => {
                    const updated = [...draft.terminology];
                    updated[idx] = { ...item, definition: e.target.value };
                    setDraft({ ...draft, terminology: updated });
                  }}
                  className="w-full bg-white border border-[#D7E5DD] rounded-lg px-3 py-2 text-sm text-[#334155]"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Section 4: Discussion Transcript */}
      {!isRemoved('transcript') && (
        <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#172554]">
                Discussion transcript
              </h3>
              <p className="text-xs text-[#475569]">
                Simulated educational transcript lines ready for quick cleanup.
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleRemoveSection('transcript')}
              aria-label="Remove discussion transcript section"
              className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#475569] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove section
            </button>
          </div>
          <div className="space-y-3">
            {draft.transcript.map((line, idx) => (
              <div
                key={line.id}
                className="flex flex-col sm:flex-row sm:items-start gap-2.5 pb-3 border-b border-[#E6F0EA] last:border-b-0 last:pb-0"
              >
                <div className="sm:w-40 shrink-0 text-xs pt-2">
                  <p className="font-semibold text-[#172554]">{line.speaker}</p>
                  <p className="font-mono text-[#64748B] tabular-nums">
                    {line.timestamp}
                  </p>
                </div>
                <textarea
                  rows={2}
                  aria-label={`Transcript line ${idx + 1}`}
                  value={line.text}
                  onChange={(e) => {
                    const updated = [...draft.transcript];
                    updated[idx] = { ...line, text: e.target.value };
                    setDraft({ ...draft, transcript: updated });
                  }}
                  className="flex-1 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] px-3 py-2 text-sm text-[#334155] focus:bg-white focus:border-[#0F766E]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      transcript: draft.transcript.filter((t) => t.id !== line.id),
                    })
                  }
                  aria-label={`Delete transcript line ${idx + 1}`}
                  className="min-h-[38px] min-w-[38px] self-end sm:self-start rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Section 5: Questions Discussed */}
      {!isRemoved('questions') && (
        <section className="rounded-2xl bg-white border border-[#D7E5DD] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#172554]">
                Questions discussed
              </h3>
              <p className="text-xs text-[#475569]">
                Student questions and educator responses kept for revision.
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleRemoveSection('questions')}
              aria-label="Remove questions discussed section"
              className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#475569] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove section
            </button>
          </div>
          <div className="space-y-3">
            {draft.questions.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl bg-[#F7FCF9] border border-[#E6F0EA] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#0F766E]">
                    {item.askedBy}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        questions: draft.questions.filter((q) => q.id !== item.id),
                      })
                    }
                    aria-label={`Remove question ${idx + 1}`}
                    className="min-h-[34px] min-w-[34px] rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <input
                  type="text"
                  aria-label={`Question ${idx + 1}`}
                  value={item.question}
                  onChange={(e) => {
                    const updated = [...draft.questions];
                    updated[idx] = { ...item, question: e.target.value };
                    setDraft({ ...draft, questions: updated });
                  }}
                  className="w-full bg-white border border-[#D7E5DD] rounded-lg px-3 py-2 text-sm font-semibold text-[#172554]"
                />
                <textarea
                  rows={2}
                  aria-label={`Answer ${idx + 1}`}
                  value={item.answer}
                  onChange={(e) => {
                    const updated = [...draft.questions];
                    updated[idx] = { ...item, answer: e.target.value };
                    setDraft({ ...draft, questions: updated });
                  }}
                  className="w-full bg-white border border-[#D7E5DD] rounded-lg px-3 py-2 text-sm text-[#334155]"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bottom Approval Bar */}
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs leading-relaxed text-[#475569] max-w-lg">
          By approving, you confirm this fictional demo teaching material is
          reviewed for educational clarity. Students will clearly see which
          sections are doctor-approved vs. additional AI-generated explanations.
        </p>
        <button
          type="button"
          onClick={() => onApproveAndShare(draft)}
          className="min-h-[48px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <CheckCircle2 className="h-4 w-4" />
          Approve &amp; Share
        </button>
      </div>
    </div>
  );
}
