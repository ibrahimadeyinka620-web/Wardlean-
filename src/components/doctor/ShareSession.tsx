import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  Link2,
} from 'lucide-react';
import type { TeachingSession } from '../../types';
import { formatDurationLabel } from '../../utils/workflow';

interface ShareSessionProps {
  session: TeachingSession;
  onBackToDashboard: () => void;
  onPreviewAsStudent: (session: TeachingSession) => void;
}

export function ShareSession({
  session,
  onBackToDashboard,
  onPreviewAsStudent,
}: ShareSessionProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const shareCode = session.shareCode ?? 'WL-4082';
  const shareUrl = `https://wardlearn.demo/join/${shareCode}`;

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard API may be blocked in restricted iframes; still confirm demo copy.
    }
    if (type === 'code') {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2200);
    } else {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  return (
    <div className="wl-fade-in max-w-2xl mx-auto space-y-6">
      <button
        type="button"
        onClick={onBackToDashboard}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#334155] hover:text-[#172554] transition-colors cursor-pointer min-h-[40px]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </button>

      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 md:p-8 space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
            <CheckCircle2 className="h-4 w-4" />
            Approved &amp; Shared (Local Demo State)
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#172554]">
            {session.title}
          </h2>
          <p className="text-sm text-[#475569]">
            {session.department} · {session.audience} ·{' '}
            <span className="tabular-nums">
              {formatDurationLabel(session.durationSeconds)}
            </span>
          </p>
        </div>

        {/* Share Code Card */}
        <div className="rounded-2xl bg-[#F0FDF4] border border-[#D7E5DD] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#475569]">
              Session sharing code
            </p>
            <p
              data-testid="share-code-display"
              className="mt-1 font-mono text-3xl md:text-4xl font-semibold tracking-wider text-[#172554] tabular-nums"
            >
              {shareCode}
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText(shareCode, 'code')}
            className="min-h-[46px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {copiedCode ? (
              <>
                <Check className="h-4 w-4" />
                Code copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy code
              </>
            )}
          </button>
        </div>

        {/* Share Link Display */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#475569] inline-flex items-center gap-1.5">
            <Link2 className="h-3.5 w-3.5 text-[#0F766E]" />
            Demo share link (not externally live)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Demo share link"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] font-mono text-xs text-[#334155]"
            />
            <button
              type="button"
              onClick={() => copyText(shareUrl, 'link')}
              className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-[#F7FCF9] border border-[#D7E5DD] text-xs font-semibold text-[#172554] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy link
                </>
              )}
            </button>
          </div>
        </div>

        {/* Session Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E6F0EA]">
          <div>
            <p className="text-xs text-[#475569]">Student audience</p>
            <p className="mt-1 text-sm font-semibold text-[#172554]">
              {session.audience}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#475569]">Status</p>
            <p className="mt-1 text-sm font-semibold text-[#0F766E]">
              Shared locally
            </p>
          </div>
          <div>
            <p className="text-xs text-[#475569]">Educator review</p>
            <p className="mt-1 text-sm font-semibold text-[#172554]">
              Verified by {session.educatorName}
            </p>
          </div>
        </div>

        <p className="rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] p-4 text-xs leading-relaxed text-[#475569]">
          <span className="font-semibold text-[#172554]">Prototype note:</span>{' '}
          Sharing is simulated locally within this browser so you can switch to
          the Student role and join immediately with{' '}
          <span className="font-mono font-semibold text-[#172554]">
            {shareCode}
          </span>
          . External distribution links are not active in this demo.
        </p>

        <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="min-h-[48px] px-5 rounded-xl bg-white hover:bg-[#F7FCF9] border border-[#D7E5DD] text-sm font-semibold text-[#172554] transition-colors cursor-pointer"
          >
            Done
          </button>
          <button
            type="button"
            onClick={() => onPreviewAsStudent(session)}
            className="min-h-[48px] px-5 rounded-xl bg-[#172554] hover:bg-[#0F172A] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <GraduationCap className="h-4 w-4" />
            Open as Student
          </button>
        </div>
      </div>
    </div>
  );
}
