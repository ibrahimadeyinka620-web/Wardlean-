import { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';

interface AIProcessingScreenProps {
  topic: string;
  department: string;
  onComplete: () => void;
}

const STAGES = [
  {
    id: 'organize',
    label: 'Organizing discussion',
    detail: 'Grouping clinical explanations and student questions',
  },
  {
    id: 'transcript',
    label: 'Preparing transcript',
    detail: 'Formatting fictional speaker turns with timestamps',
  },
  {
    id: 'extract',
    label: 'Extracting teaching points',
    detail: 'Identifying terminology and core concepts',
  },
  {
    id: 'structure',
    label: 'Structuring learning material',
    detail: 'Separating doctor-review draft and interdisciplinary notes',
  },
];

export function AIProcessingScreen({
  topic,
  department,
  onComplete,
}: AIProcessingScreenProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const completedRef = useRef(false);

  const finishOnce = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    const timers: number[] = [];
    timers.push(window.setTimeout(() => setActiveIndex(1), 650));
    timers.push(window.setTimeout(() => setActiveIndex(2), 1350));
    timers.push(window.setTimeout(() => setActiveIndex(3), 2050));
    timers.push(window.setTimeout(() => setActiveIndex(4), 2750));
    timers.push(window.setTimeout(finishOnce, 3250));

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progressPercent = Math.min(100, Math.round((activeIndex / STAGES.length) * 100));

  return (
    <div className="wl-fade-in max-w-xl mx-auto">
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 md:p-8 space-y-6">
        <div className="space-y-2 text-center">
          <p className="text-xs font-medium text-[#0F766E]">
            Simulated Demo Processing · No real AI API called
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-[#172554]">
            Preparing teaching material for review
          </h2>
          <p className="text-sm text-[#475569]">
            {topic.trim() || `${department} Teaching Round`} · {department}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
            <span>Progress</span>
            <span className="font-mono tabular-nums text-[#172554]">
              {progressPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full rounded-full bg-[#E6F6F4] overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[#0F766E] transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Stage List */}
        <ol className="divide-y divide-[#E6F0EA] border border-[#E6F0EA] rounded-xl overflow-hidden">
          {STAGES.map((stage, index) => {
            const done = activeIndex > index;
            const current = activeIndex === index;
            return (
              <li
                key={stage.id}
                className={`p-4 flex items-center gap-3.5 transition-colors ${
                  current ? 'bg-[#F7FCF9]' : 'bg-white'
                }`}
              >
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    done
                      ? 'bg-[#0F766E] text-white'
                      : current
                        ? 'bg-[#E6F6F4] text-[#0F766E]'
                        : 'bg-[#F1F5F9] text-[#94A3B8]'
                  }`}
                >
                  {done ? (
                    <Check className="h-4 w-4" strokeWidth={2.4} />
                  ) : current ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span className="text-xs font-semibold tabular-nums">
                      {index + 1}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold ${
                      done || current ? 'text-[#172554]' : 'text-[#64748B]'
                    }`}
                  >
                    {stage.label}
                  </p>
                  <p className="text-xs text-[#475569]">{stage.detail}</p>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={finishOnce}
            className="text-xs font-semibold text-[#0F766E] hover:text-[#0D645D] transition-colors cursor-pointer min-h-[36px] px-3"
          >
            Continue to Doctor Review now
          </button>
        </div>
      </div>
    </div>
  );
}
