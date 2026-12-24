import { useState, type FormEvent } from 'react';
import { ArrowLeft, Mic, Users } from 'lucide-react';
import type { AudienceType } from '../../types';
import { DEPARTMENTS } from '../../data/demoData';

interface SessionSetupProps {
  onBack: () => void;
  onStartDemoSession: (config: {
    topic: string;
    department: string;
    audience: AudienceType;
  }) => void;
}

const AUDIENCE_OPTIONS: { value: AudienceType; label: string; detail: string }[] = [
  {
    value: 'Medical & Engineering',
    label: 'Medical & Engineering',
    detail: 'Dual learning lenses',
  },
  {
    value: 'Medical Students',
    label: 'Medical Students',
    detail: 'Clinical focus',
  },
  {
    value: 'Engineering Students',
    label: 'Engineering Students',
    detail: 'Device & materials focus',
  },
];

export function SessionSetup({ onBack, onStartDemoSession }: SessionSetupProps) {
  const [topic, setTopic] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [audience, setAudience] = useState<AudienceType>('Medical & Engineering');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onStartDemoSession({ topic, department, audience });
  };

  return (
    <div className="wl-fade-in max-w-2xl mx-auto space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#334155] hover:text-[#172554] transition-colors cursor-pointer min-h-[40px]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </button>

      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 md:p-8 space-y-6">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-[#172554]">
            Set up a teaching session
          </h2>
          <p className="text-sm leading-relaxed text-[#475569]">
            Keep setup quick before you start teaching. Topic is optional—WardLearn
            will organize a draft based on your department and demo discussion.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Teaching Topic (Optional) */}
          <div className="space-y-2">
            <label
              htmlFor="teaching-topic"
              className="block text-sm font-semibold text-[#172554]"
            >
              Teaching topic{' '}
              <span className="font-normal text-[#475569]">(optional)</span>
            </label>
            <input
              id="teaching-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Tibial plateau fracture fixation & plate load paths"
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-sm text-[#172554] placeholder:text-[#64748B] focus:bg-white focus:border-[#0F766E] transition-colors"
            />
          </div>

          {/* Department */}
          <div className="space-y-2">
            <label
              htmlFor="department-select"
              className="block text-sm font-semibold text-[#172554]"
            >
              Department
            </label>
            <select
              id="department-select"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] text-sm text-[#172554] focus:bg-white focus:border-[#0F766E] transition-colors cursor-pointer"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Student Audience */}
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-[#172554] inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#0F766E]" />
              Student audience
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {AUDIENCE_OPTIONS.map((opt) => {
                const selected = audience === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAudience(opt.value)}
                    aria-pressed={selected}
                    className={`min-h-[68px] p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#E6F6F4] border-[#0F766E] text-[#172554]'
                        : 'bg-[#F7FCF9] border-[#D7E5DD] text-[#334155] hover:bg-white'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#172554] leading-snug">
                      {opt.label}
                    </p>
                    <p className="mt-0.5 text-xs text-[#475569]">{opt.detail}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Privacy & Demo Notice */}
          <div className="rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] p-4 text-xs leading-relaxed text-[#475569]">
            <span className="font-semibold text-[#172554]">
              DEMO DATA — NOT FOR REAL PATIENTS:
            </span>{' '}
            On the next screen you can record live teaching audio with your
            microphone or upload an audio file. Audio is transcribed on the server
            and never saved permanently.
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[48px] px-5 rounded-xl border border-[#D7E5DD] text-sm font-semibold text-[#334155] hover:bg-[#F7FCF9] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[48px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Mic className="h-4 w-4" />
              Continue to Audio Capture
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
