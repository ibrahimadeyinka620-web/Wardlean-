import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Bookmark,
  FileAudio,
  Mic,
  Pause,
  Play,
  ShieldAlert,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AudienceType, PendingAudioCapture } from '../../types';
import {
  AUTHORIZATION_CONFIRMATION_TEXT,
  normalizeAudioMimeType,
  validateAudioPayload,
} from '../../utils/transcription';
import { formatTimer } from '../../utils/workflow';

interface TeachingSessionRecorderProps {
  topic: string;
  department: string;
  audience: AudienceType;
  onAudioCaptured: (capture: PendingAudioCapture, markers: string[]) => void;
  onCancel: () => void;
}

type CaptureMode = 'microphone' | 'upload';
type RecordingPhase = 'idle' | 'requesting' | 'recording' | 'paused';

const WAVE_BAR_COUNT = 28;
const DEFAULT_BAR_HEIGHTS = [
  16, 24, 18, 28, 20, 26, 16, 30, 22, 24, 18, 28, 20, 26,
  16, 28, 22, 18, 26, 18, 24, 20, 28, 16, 24, 18, 22, 16,
];

function selectSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function TeachingSessionRecorder({
  topic,
  department,
  audience,
  onAudioCaptured,
  onCancel,
}: TeachingSessionRecorderProps) {
  const [captureMode, setCaptureMode] = useState<CaptureMode>('microphone');
  const [confirmedAuth, setConfirmedAuth] = useState(false);

  // Microphone recording state
  const [phase, setPhase] = useState<RecordingPhase>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [markers, setMarkers] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [supportsPause, setSupportsPause] = useState(true);

  // File upload state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string | null>(null);
  const [uploadDuration, setUploadDuration] = useState<number>(0);

  // MediaRecorder & Web Audio refs
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const elapsedRef = useRef(0);
  const markersRef = useRef<string[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const waveBarsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const discardedStopRef = useRef(false);

  const micSupported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  useEffect(() => {
    markersRef.current = markers;
  }, [markers]);

  const stopWaveformAnimation = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    waveBarsRef.current.forEach((bar, idx) => {
      if (bar) {
        bar.style.height = `${DEFAULT_BAR_HEIGHTS[idx % DEFAULT_BAR_HEIGHTS.length]}px`;
      }
    });
  };

  const cleanupMediaResources = () => {
    stopWaveformAnimation();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        discardedStopRef.current = true;
        recorderRef.current.stop();
      } catch {
        // Ignore stop cleanup errors
      }
    }
    recorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupMediaResources();
      if (uploadPreviewUrl) {
        URL.revokeObjectURL(uploadPreviewUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Duration timer during active recording
  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const startWaveformLoop = () => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (!analyserRef.current) return;
      analyser.getByteFrequencyData(dataArray);
      const step = Math.max(1, Math.floor(dataArray.length / WAVE_BAR_COUNT));

      for (let i = 0; i < WAVE_BAR_COUNT; i += 1) {
        const bar = waveBarsRef.current[i];
        if (!bar) continue;
        const val = dataArray[Math.min(dataArray.length - 1, i * step)] ?? 0;
        const normalized = val / 255;
        const heightPx = Math.round(12 + normalized * 52);
        bar.style.height = `${heightPx}px`;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  const handleStartRecording = async () => {
    setErrorMessage(null);
    if (!confirmedAuth) {
      setErrorMessage(
        'Please confirm the teaching & no-patient-identifier checkbox before starting recording.'
      );
      return;
    }
    if (!micSupported) {
      setErrorMessage(
        'Live microphone recording is not supported in this browser. Switch to Upload Audio File to continue.'
      );
      return;
    }

    setPhase('requesting');
    chunksRef.current = [];
    discardedStopRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = selectSupportedRecorderMime();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;
      setSupportsPause(
        typeof recorder.pause === 'function' && typeof recorder.resume === 'function'
      );

      // Setup optional live Web Audio analyser for real waveform visualization
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          source.connect(analyser);
          audioContextRef.current = ctx;
          analyserRef.current = analyser;
          startWaveformLoop();
        }
      } catch {
        // Waveform visualization is progressive enhancement; recording continues without it
      }

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        cleanupMediaResources();
        setPhase('idle');
        setErrorMessage(
          'An unexpected microphone recording error occurred. Try recording again or upload an audio file.'
        );
      };

      recorder.onstop = () => {
        const wasDiscarded = discardedStopRef.current;
        const capturedChunks = [...chunksRef.current];
        const recorderMime = recorder.mimeType || preferredMime || 'audio/webm';
        const duration = Math.max(1, elapsedRef.current);

        // Release mic & audio context immediately after stopping
        stopWaveformAnimation();
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((track) => track.stop());
          mediaStreamRef.current = null;
        }
        if (audioContextRef.current) {
          void audioContextRef.current.close().catch(() => {});
          audioContextRef.current = null;
        }
        analyserRef.current = null;
        recorderRef.current = null;

        if (wasDiscarded) {
          return;
        }

        const rawBlob = new Blob(capturedChunks, { type: recorderMime });
        const check = validateAudioPayload({
          sizeBytes: rawBlob.size,
          mimeType: recorderMime,
          fileName: 'teaching-recording.webm',
        });

        if (!check.ok) {
          setPhase('idle');
          setElapsedSeconds(0);
          setErrorMessage(check.error);
          return;
        }

        const normalizedBlob = new Blob([rawBlob], { type: check.mimeType });
        const objectUrl = URL.createObjectURL(normalizedBlob);
        const ext = check.mimeType.split('/')[1] || 'webm';

        onAudioCaptured(
          {
            blob: normalizedBlob,
            mimeType: check.mimeType,
            fileName: `teaching-recording.${ext}`,
            sourceType: 'microphone',
            durationSeconds: duration,
            objectUrl,
          },
          markersRef.current
        );
      };

      setElapsedSeconds(0);
      setMarkers([]);
      recorder.start(500);
      setPhase('recording');
    } catch (err) {
      cleanupMediaResources();
      setPhase('idle');
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorMessage(
          'Microphone permission was denied. Allow microphone access in your browser settings or switch to Upload Audio File.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setErrorMessage(
          'No microphone was found on this device. Connect a microphone or upload an audio file instead.'
        );
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setErrorMessage(
          'Your microphone is busy in another application. Close other audio apps or upload an audio file.'
        );
      } else {
        setErrorMessage(
          'Could not access the microphone. Check permissions or switch to Upload Audio File.'
        );
      }
    }
  };

  const handlePauseResume = () => {
    const recorder = recorderRef.current;
    if (!recorder || !supportsPause) return;

    if (phase === 'recording' && recorder.state === 'recording') {
      recorder.pause();
      stopWaveformAnimation();
      setPhase('paused');
    } else if (phase === 'paused' && recorder.state === 'paused') {
      recorder.resume();
      startWaveformLoop();
      setPhase('recording');
    }
  };

  const handleStopAndTranscribe = () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      setErrorMessage('No active recording found. Start recording or upload an audio file.');
      setPhase('idle');
      return;
    }
    discardedStopRef.current = false;
    try {
      recorder.stop();
    } catch {
      cleanupMediaResources();
      setPhase('idle');
      setErrorMessage('Failed to finalize the recording. Please try again.');
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = event.target.files?.[0];
    if (!file) return;

    const validation = validateAudioPayload({
      sizeBytes: file.size,
      mimeType: file.type,
      fileName: file.name,
    });

    if (!validation.ok) {
      setErrorMessage(validation.error);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (uploadPreviewUrl) {
      URL.revokeObjectURL(uploadPreviewUrl);
    }

    const previewUrl = URL.createObjectURL(file);
    setUploadedFile(file);
    setUploadPreviewUrl(previewUrl);
    setUploadDuration(0);
  };

  const handleClearUpload = () => {
    if (uploadPreviewUrl) {
      URL.revokeObjectURL(uploadPreviewUrl);
    }
    setUploadedFile(null);
    setUploadPreviewUrl(null);
    setUploadDuration(0);
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmitUpload = () => {
    setErrorMessage(null);
    if (!confirmedAuth) {
      setErrorMessage(
        'Please confirm the teaching & no-patient-identifier checkbox before transcribing audio.'
      );
      return;
    }
    if (!uploadedFile) {
      setErrorMessage('Select an audio file to transcribe.');
      return;
    }
    const validation = validateAudioPayload({
      sizeBytes: uploadedFile.size,
      mimeType: uploadedFile.type,
      fileName: uploadedFile.name,
    });
    if (!validation.ok) {
      setErrorMessage(validation.error);
      return;
    }

    const mime =
      normalizeAudioMimeType(uploadedFile.type, uploadedFile.name) ?? validation.mimeType;
    const objectUrl = uploadPreviewUrl || URL.createObjectURL(uploadedFile);

    onAudioCaptured(
      {
        blob: uploadedFile,
        mimeType: mime,
        fileName: uploadedFile.name,
        sourceType: 'upload',
        durationSeconds: Math.max(1, Math.round(uploadDuration || 30)),
        objectUrl,
      },
      markers
    );
  };

  const handleAddMarker = () => {
    const stamp = formatTimer(elapsedSeconds);
    setMarkers((prev) => [...prev, stamp]);
  };

  const handleCancelAll = () => {
    cleanupMediaResources();
    handleClearUpload();
    onCancel();
  };

  const isActiveCapture = phase === 'recording' || phase === 'paused' || phase === 'requesting';

  return (
    <div className="wl-fade-in max-w-2xl mx-auto space-y-6">
      <div className="rounded-2xl bg-white border border-[#D7E5DD] p-6 md:p-8 space-y-6">
        {/* Session Context & Status */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center gap-2 text-xs font-semibold">
            {phase === 'recording' ? (
              <>
                <span
                  className="h-2.5 w-2.5 rounded-full bg-[#DC2626] wl-rec-dot"
                  aria-hidden="true"
                />
                <span className="text-[#DC2626]">Recording live · Microphone active</span>
              </>
            ) : phase === 'paused' ? (
              <>
                <span className="h-2.5 w-2.5 rounded-full bg-[#B45309]" aria-hidden="true" />
                <span className="text-[#B45309]">Recording paused</span>
              </>
            ) : phase === 'requesting' ? (
              <span className="text-[#0F766E]">Waiting for microphone permission...</span>
            ) : (
              <span className="text-[#0F766E]">
                Real Teaching Audio Capture · Gemini Transcription
              </span>
            )}
          </div>

          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#172554] text-balance">
            {topic.trim() || `${department} Teaching Round`}
          </h2>
          <p className="text-xs text-[#475569]">
            {department} · {audience} · Temporary audio only (not permanently stored)
          </p>
        </div>

        {/* Required Privacy & Authorization Confirmation */}
        <div className="rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#172554]">
            <ShieldAlert className="h-4 w-4 text-[#0F766E] shrink-0" />
            <span>DEMO DATA — NOT FOR REAL PATIENTS</span>
          </div>
          <label className="flex items-start gap-3 cursor-pointer text-xs leading-relaxed text-[#334155]">
            <input
              type="checkbox"
              checked={confirmedAuth}
              disabled={isActiveCapture}
              onChange={(e) => {
                setConfirmedAuth(e.target.checked);
                if (e.target.checked && errorMessage?.includes('checkbox')) {
                  setErrorMessage(null);
                }
              }}
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#0F766E] focus:ring-[#0F766E] shrink-0 cursor-pointer"
            />
            <span>{AUTHORIZATION_CONFIRMATION_TEXT}</span>
          </label>
        </div>

        {/* Mode Switcher: Microphone vs File Upload */}
        <div
          role="group"
          aria-label="Choose audio input method"
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F0FDF4] border border-[#D7E5DD]"
        >
          <button
            type="button"
            disabled={isActiveCapture}
            onClick={() => {
              setCaptureMode('microphone');
              setErrorMessage(null);
            }}
            aria-pressed={captureMode === 'microphone'}
            className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
              captureMode === 'microphone'
                ? 'bg-white text-[#172554] shadow-xs'
                : 'text-[#475569] hover:text-[#172554]'
            }`}
          >
            <Mic className="h-4 w-4 text-[#0F766E]" />
            Record Microphone
          </button>
          <button
            type="button"
            disabled={isActiveCapture}
            onClick={() => {
              setCaptureMode('upload');
              setErrorMessage(null);
            }}
            aria-pressed={captureMode === 'upload'}
            className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
              captureMode === 'upload'
                ? 'bg-white text-[#172554] shadow-xs'
                : 'text-[#475569] hover:text-[#172554]'
            }`}
          >
            <Upload className="h-4 w-4 text-[#0F766E]" />
            Upload Audio File
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 flex items-start gap-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />
            <div className="space-y-1.5 flex-1">
              <p className="leading-relaxed">{errorMessage}</p>
              {captureMode === 'microphone' && !isActiveCapture && (
                <button
                  type="button"
                  onClick={() => {
                    setCaptureMode('upload');
                    setErrorMessage(null);
                  }}
                  className="font-semibold text-[#991B1B] underline cursor-pointer"
                >
                  Switch to Upload Audio File instead
                </button>
              )}
            </div>
          </div>
        )}

        {captureMode === 'microphone' ? (
          <div className="space-y-6 text-center">
            {!micSupported && (
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4 text-xs text-[#92400E] text-left">
                Live microphone recording is unavailable in this browser. Switch to{' '}
                <button
                  type="button"
                  onClick={() => setCaptureMode('upload')}
                  className="font-semibold underline cursor-pointer"
                >
                  Upload Audio File
                </button>{' '}
                to upload an MP3, WAV, M4A, or WebM recording.
              </div>
            )}

            {/* Timer Display */}
            <div
              aria-live="polite"
              aria-label={`Session duration ${formatTimer(elapsedSeconds)}`}
              className="font-mono text-5xl md:text-6xl font-semibold tracking-tight text-[#172554] tabular-nums"
            >
              {formatTimer(elapsedSeconds)}
            </div>

            {/* Live Microphone Waveform Visualization */}
            <div
              role="img"
              aria-label={
                phase === 'recording'
                  ? 'Live microphone audio waveform'
                  : phase === 'paused'
                    ? 'Audio waveform paused'
                    : 'Audio waveform ready'
              }
              className="h-24 px-4 rounded-2xl bg-[#F7FCF9] border border-[#D7E5DD] flex items-center justify-center gap-1.5 overflow-hidden"
            >
              {DEFAULT_BAR_HEIGHTS.map((height, index) => (
                <span
                  key={index}
                  ref={(el) => {
                    waveBarsRef.current[index] = el;
                  }}
                  className={`w-1.5 rounded-full transition-[height,background-color] duration-75 ${
                    phase === 'recording'
                      ? 'bg-[#0F766E]'
                      : phase === 'paused'
                        ? 'bg-[#B45309]/60'
                        : 'bg-[#CBD5E1]'
                  }`}
                  style={{ height: `${height}px` }}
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

            {/* Microphone Controls */}
            {phase === 'idle' || phase === 'requesting' ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={!micSupported || !confirmedAuth || phase === 'requesting'}
                  onClick={() => void handleStartRecording()}
                  className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] disabled:opacity-45 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Mic className="h-4 w-4" />
                  {phase === 'requesting' ? 'Requesting Microphone...' : 'Start Recording'}
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                {supportsPause && (
                  <button
                    type="button"
                    onClick={handlePauseResume}
                    className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl bg-[#F0FDF4] hover:bg-[#E6F6F4] border border-[#D7E5DD] text-[#172554] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {phase === 'paused' ? (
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
                )}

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
                  onClick={handleStopAndTranscribe}
                  className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-[#172554] hover:bg-[#0F172A] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop &amp; Transcribe
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#F7FCF9] p-6 text-center space-y-3">
              <FileAudio className="h-8 w-8 text-[#0F766E] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#172554]">
                  Select a pre-recorded teaching audio file
                </p>
                <p className="text-xs text-[#475569]">
                  Supports MP3, WAV, M4A, WebM, OGG, AAC, or FLAC (up to 20 MB)
                </p>
              </div>
              <div>
                <label
                  htmlFor="audio-file-upload"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-white hover:bg-[#F0FDF4] border border-[#D7E5DD] text-xs font-semibold text-[#172554] cursor-pointer transition-colors"
                >
                  <Upload className="h-4 w-4 text-[#0F766E]" />
                  {uploadedFile ? 'Choose a different file' : 'Choose audio file'}
                </label>
                <input
                  ref={fileInputRef}
                  id="audio-file-upload"
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg,.aac,.flac"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </div>
            </div>

            {uploadedFile && uploadPreviewUrl && (
              <div className="rounded-xl bg-[#F7FCF9] border border-[#D7E5DD] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#172554] truncate">
                      {uploadedFile.name}
                    </p>
                    <p className="text-xs text-[#475569] tabular-nums">
                      {formatBytes(uploadedFile.size)}
                      {uploadDuration > 0
                        ? ` · ${formatTimer(Math.round(uploadDuration))}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearUpload}
                    aria-label="Remove selected audio file"
                    className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-[#475569] hover:text-[#DC2626] hover:bg-[#FEF2F2] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
                <audio
                  controls
                  src={uploadPreviewUrl}
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur) && dur > 0) {
                      setUploadDuration(dur);
                    }
                  }}
                  className="w-full h-10"
                />
              </div>
            )}

            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={!uploadedFile || !confirmedAuth}
                onClick={handleSubmitUpload}
                className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] disabled:opacity-45 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                <Upload className="h-4 w-4" />
                Transcribe &amp; Generate Notes
              </button>
            </div>
          </div>
        )}

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={handleCancelAll}
            className="text-xs font-medium text-[#64748B] hover:text-[#172554] transition-colors cursor-pointer"
          >
            Cancel and return to dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
