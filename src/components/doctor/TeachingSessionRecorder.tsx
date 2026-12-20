import { useEffect, useState } from 'react';
import { Bookmark, Pause, Play, Square } from 'lucide-react';
import type { AudienceType } from '../../types';
import { formatTimer } from '../../utils/workflow';

interface TeachingSessionRecorderProps {
  topic: string;
  department: string;
  audience: AudienceType;
  onEndSession: (durationSeconds: number, markers: string[]) => void;
  onCancel: () => void;
}

const WAVE_BARS = [
  0.42, 0.72, 0.55, 0.92, 0.64, 0.85, 0.48, 0.96, 0.68, 0.78,
  0.52, 0.9, 0.61, 0.82, 0.45, 0.94, 0.71, 0.6, 0.88, 0.53,
  0.76, 0.63, 0.91, 0.49, 0.8, 0.58, 0.73, 0.44,
];

export function TeachingSessionRecorder({
  topic,
  department,
  audience,
  onEndSession,
  onCancel,
}: TeachingSessionRecorderProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [markers, setMarkers] = useState<string[]>([]);

  useEffect(() => {
    if (isPaused) {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const handleAddMarker = () => {
    const stamp = formatTimer(elapsedSeconds);
    setMarkers((prev) => [...prev, stamp]);
  };

  return (
    <div className="wl-fade-in max-w-2xl mx-auto space-y-6">
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 md:p-10 text-center space-y-8">
        {/* Status Indicator */}
        <div className="flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 text-sm font-semibold">
            {isPaused ? (
              <>
                <span className="h-2.5 w-2.5 rounded-full bg-[#B45309]" aria-hidden="true" />
                <span className="text-[#B45309]">Paused · Simulated demo</span>
              </>
            ) : (
              <>
                <span
                  className="h-2.5 w-2.5 rounded-full bg-[#DC2626] wl-rec-dot"
                  aria-hidden="true"
                />
                <span className="text-[#172554]">Recording · Simulated demo</span>
              </>
            )}
          </div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#172554] text-balance">
            {topic.trim() || `${department} Teaching Round`}
          </h2>
          <p className="text-xs text-[#475569]">
            {department} · {audience} · No real audio is captured
          </p>
        </div>

        {/* Timer Display */}
        <div
          aria-live="polite"
          aria-label={`Session duration ${formatTimer(elapsedSeconds)}`}
          className="font-mono text-5xl md:text-6xl font-semibold tracking-tight text-[#172554] tabular-nums"
        >
          {formatTimer(elapsedSeconds)}
        </div>

        {/* Waveform Visualization */}
        <div
          role="img"
          aria-label={isPaused ? 'Simulated audio waveform paused' : 'Simulated audio waveform active'}
          className="h-24 px-4 rounded-2xl bg-[#F7FCF9] border border-[#D7E5DD] flex items-center justify-center gap-1.5 overflow-hidden"
        >
          {WAVE_BARS.map((peak, index) => (
            <span
              key={index}
              className={`w-1.5 rounded-full transition-colors ${
                isPaused ? 'bg-[#94A3B8] wl-wave-paused' : 'bg-[#0F766E] wl-wave-bar'
              }`}
              style={{
                height: `${Math.round(peak * 64)}px`,
                animationDelay: `${(index % 7) * 0.14}s`,
                animationDuration: `${0.85 + (index % 5) * 0.16}s`,
              }}
            />
          ))}
        </div>

        {/* Flagged Key Moments */}
        {markers.length > 0 && (
          <div className="text-xs text-[#334155]">
            Key moments flagged:{' '}
            <span className="font-mono tabular-nums text-[#0F766E] font-medium">
              {markers.join(' · ')}
            </span>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl bg-[#F0FDF4] hover:bg-[#E6F6F4] border border-[#D7E5DD] text-[#172554] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {isPaused ? (
              <>
                <Play className="h-4 w-4 text-[#0F766E]" />
                Resume
              </>
            ) : (
              <>
                <Pause className="h-4 w-4 text-[#172554]" />
                Pause
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleAddMarker}
            className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl bg-white hover:bg-[#F7FCF9] border border-[#D7E5DD] text-[#334155] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Bookmark className="h-4 w-4 text-[#0F766E]" />
            Mark key point
          </button>

          <button
            type="button"
            onClick={() => onEndSession(elapsedSeconds, markers)}
            className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-[#172554] hover:bg-[#0F172A] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            End Session
          </button>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-[#64748B] hover:text-[#172554] transition-colors cursor-pointer"
        >
          Cancel and return to dashboard
        </button>
      </div>
    </div>
  );
}
