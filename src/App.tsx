import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Mic } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { DoctorDashboard } from './components/doctor/DoctorDashboard';
import { DoctorSessions } from './components/doctor/DoctorSessions';
import { DoctorStudents } from './components/doctor/DoctorStudents';
import { SessionSetup } from './components/doctor/SessionSetup';
import { TeachingSessionRecorder } from './components/doctor/TeachingSessionRecorder';
import { AIProcessingScreen } from './components/doctor/AIProcessingScreen';
import { DoctorReview } from './components/doctor/DoctorReview';
import { ShareSession } from './components/doctor/ShareSession';
import { StudentDashboard } from './components/student/StudentDashboard';
import { JoinSessionView } from './components/student/JoinSessionView';
import { StudentLearningLibrary } from './components/student/StudentLearningLibrary';
import { LearningSessionView } from './components/student/LearningSessionView';
import { StudentRevision } from './components/student/StudentRevision';
import { ProfileView } from './components/shared/ProfileView';
import {
  createEmptyStudentProgress,
  createInitialState,
  DEMO_STUDENTS,
} from './data/demoData';
import type {
  AdaptiveQuestion,
  AssistantMessage,
  AudienceType,
  DoctorFlowView,
  DoctorNavTab,
  PendingAudioCapture,
  PerspectiveMode,
  StudentFlowView,
  StudentNavTab,
  StudentProgressState,
  TeachingSession,
  UserRole,
  WardLearnState,
} from './types';
import { generateSessionCode } from './utils/workflow';
import {
  markPerspectiveVisited,
  recordQuestionAttempt,
  recordQuizSubmission,
} from './utils/revisionEngine';

const STORAGE_KEY = 'wardlearn_demo_state_v1';

function normalizeStudentProgress(
  raw: Partial<StudentProgressState> | undefined,
  fallbackPerspective: PerspectiveMode = 'common'
): StudentProgressState {
  const base = createEmptyStudentProgress(fallbackPerspective);
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    completedSessionIds: Array.isArray(raw.completedSessionIds)
      ? raw.completedSessionIds
      : base.completedSessionIds,
    masteredFlashcardIds: Array.isArray(raw.masteredFlashcardIds)
      ? raw.masteredFlashcardIds
      : base.masteredFlashcardIds,
    reviewAgainFlashcardIds: Array.isArray(raw.reviewAgainFlashcardIds)
      ? raw.reviewAgainFlashcardIds
      : base.reviewAgainFlashcardIds,
    quizScores: raw.quizScores ?? base.quizScores,
    assistantHistory: raw.assistantHistory ?? base.assistantHistory,
    sessionRevision: raw.sessionRevision ?? base.sessionRevision,
    preferredPerspective: raw.preferredPerspective ?? fallbackPerspective,
  };
}

function loadInitialState(): WardLearnState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<WardLearnState>;
    if (!parsed || !Array.isArray(parsed.sessions)) {
      return createInitialState();
    }
    const fresh = createInitialState();
    const activeStudentId =
      parsed.activeStudentId &&
      DEMO_STUDENTS.some((s) => s.id === parsed.activeStudentId)
        ? parsed.activeStudentId
        : 'st-1';

    const studentProgressById: Record<string, StudentProgressState> = {};
    for (const student of DEMO_STUDENTS) {
      const storedForStudent = parsed.studentProgressById?.[student.id];
      if (storedForStudent) {
        studentProgressById[student.id] = normalizeStudentProgress(
          storedForStudent,
          student.preferredPerspective
        );
      } else if (student.id === 'st-1' && parsed.progress) {
        // Seamless migration from older v1 single-progress localStorage
        studentProgressById[student.id] = normalizeStudentProgress(
          parsed.progress,
          student.preferredPerspective
        );
      } else {
        studentProgressById[student.id] =
          fresh.studentProgressById[student.id] ??
          createEmptyStudentProgress(student.preferredPerspective);
      }
    }

    const activeProgress =
      studentProgressById[activeStudentId] ?? fresh.progress;

    return {
      role: parsed.role === 'student' ? 'student' : 'doctor',
      activeStudentId,
      sessions: parsed.sessions,
      progress: activeProgress,
      studentProgressById,
    };
  } catch {
    return createInitialState();
  }
}

export default function App() {
  const [state, setState] = useState<WardLearnState>(loadInitialState);

  // Navigation state
  const [doctorTab, setDoctorTab] = useState<DoctorNavTab>('home');
  const [doctorFlow, setDoctorFlow] = useState<DoctorFlowView>('dashboard');
  const [studentTab, setStudentTab] = useState<StudentNavTab>('home');
  const [studentFlow, setStudentFlow] = useState<StudentFlowView>('dashboard');

  // Active workflow session data
  const [pendingConfig, setPendingConfig] = useState<{
    topic: string;
    department: string;
    audience: AudienceType;
    durationSeconds: number;
    markers: string[];
  }>({
    topic: '',
    department: 'Orthopaedics',
    audience: 'Medical & Engineering',
    durationSeconds: 0,
    markers: [],
  });
  const [pendingAudio, setPendingAudio] = useState<PendingAudioCapture | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [revisionSessionId, setRevisionSessionId] = useState<string | undefined>(
    undefined
  );

  // Persist text-only session state & student progress to localStorage (never raw audio)
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted browsers.
    }
  }, [state]);

  const clearPendingAudio = useCallback(() => {
    setPendingAudio((prev) => {
      if (prev?.objectUrl) {
        URL.revokeObjectURL(prev.objectUrl);
      }
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (pendingAudio?.objectUrl) {
        URL.revokeObjectURL(pendingAudio.objectUrl);
      }
    };
  }, [pendingAudio]);

  const activeStudent =
    DEMO_STUDENTS.find((s) => s.id === state.activeStudentId) ?? DEMO_STUDENTS[0];
  const currentProgress =
    state.studentProgressById[activeStudent.id] ?? state.progress;

  const updateActiveStudentProgress = useCallback(
    (updater: (prev: StudentProgressState) => StudentProgressState) => {
      setState((prev) => {
        const studentId = prev.activeStudentId;
        const current =
          prev.studentProgressById[studentId] ??
          prev.progress ??
          createEmptyStudentProgress();
        const nextProgress = updater(current);
        return {
          ...prev,
          progress: nextProgress,
          studentProgressById: {
            ...prev.studentProgressById,
            [studentId]: nextProgress,
          },
        };
      });
    },
    []
  );

  const activeSession =
    state.sessions.find((s) => s.id === activeSessionId) ??
    state.sessions[0] ??
    null;

  const handleRoleChange = (nextRole: UserRole) => {
    setState((prev) => ({ ...prev, role: nextRole }));
    if (nextRole === 'doctor') {
      setDoctorFlow('dashboard');
      setDoctorTab('home');
    } else {
      setStudentFlow('dashboard');
      setStudentTab('home');
    }
  };

  const handleSelectTab = (tab: DoctorNavTab | StudentNavTab) => {
    if (state.role === 'doctor') {
      setDoctorTab(tab as DoctorNavTab);
      setDoctorFlow('dashboard');
    } else {
      setStudentTab(tab as StudentNavTab);
      setStudentFlow('dashboard');
    }
  };

  // Doctor workflow handlers
  const openSessionSetup = () => {
    clearPendingAudio();
    setDoctorTab('home');
    setDoctorFlow('setup');
  };

  const handleStartDemoSession = (config: {
    topic: string;
    department: string;
    audience: AudienceType;
  }) => {
    clearPendingAudio();
    setPendingConfig({ ...config, durationSeconds: 0, markers: [] });
    setDoctorFlow('recording');
  };

  const handleAudioCaptured = (capture: PendingAudioCapture, markers: string[]) => {
    setPendingAudio((prev) => {
      if (prev?.objectUrl && prev.objectUrl !== capture.objectUrl) {
        URL.revokeObjectURL(prev.objectUrl);
      }
      return capture;
    });
    setPendingConfig((prev) => ({
      ...prev,
      durationSeconds: capture.durationSeconds,
      markers,
    }));
    setDoctorFlow('processing');
  };

  const handleProcessingComplete = useCallback((newDraft: TeachingSession) => {
    setState((prev) => ({
      ...prev,
      sessions: [newDraft, ...prev.sessions],
    }));
    setActiveSessionId(newDraft.id);
    setDoctorFlow('review');
  }, []);

  const handleReviewExistingSession = (session: TeachingSession) => {
    setActiveSessionId(session.id);
    setDoctorTab('home');
    setDoctorFlow('review');
  };

  const handleSaveDraft = (updated: TeachingSession) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => (s.id === updated.id ? updated : s)),
    }));
  };

  const handleApproveAndShare = (updated: TeachingSession) => {
    let resolvedSessionId = updated.id;
    setState((prev) => {
      const existingCodes = prev.sessions
        .filter((s) => s.id !== updated.id && s.shareCode)
        .map((s) => s.shareCode as string);
      const code = updated.shareCode ?? generateSessionCode(existingCodes);
      const approved: TeachingSession = {
        ...updated,
        status: 'shared',
        shareCode: code,
        dateLabel: updated.dateLabel.includes('Draft')
          ? 'Today · Approved Demo'
          : updated.dateLabel,
        learnersReached: updated.learnersReached > 0 ? updated.learnersReached : 1,
      };
      resolvedSessionId = approved.id;
      return {
        ...prev,
        sessions: prev.sessions.map((s) => (s.id === approved.id ? approved : s)),
      };
    });
    clearPendingAudio();
    setActiveSessionId(resolvedSessionId);
    setDoctorFlow('share');
  };

  const handleViewShareSession = (session: TeachingSession) => {
    setActiveSessionId(session.id);
    setDoctorTab('home');
    setDoctorFlow('share');
  };

  const handleSelectStudent = (studentId: string) => {
    const target = DEMO_STUDENTS.find((s) => s.id === studentId);
    if (!target) return;
    setState((prev) => {
      const nextProgress =
        prev.studentProgressById[studentId] ??
        createEmptyStudentProgress(target.preferredPerspective);
      return {
        ...prev,
        activeStudentId: studentId,
        progress: nextProgress,
        studentProgressById: {
          ...prev.studentProgressById,
          [studentId]: nextProgress,
        },
      };
    });
  };

  const handlePreviewAsStudent = (session: TeachingSession) => {
    setActiveSessionId(session.id);
    setState((prev) => {
      const current =
        prev.studentProgressById[prev.activeStudentId] ?? prev.progress;
      const nextProgress: StudentProgressState = {
        ...current,
        lastViewedSessionId: session.id,
      };
      return {
        ...prev,
        role: 'student',
        progress: nextProgress,
        studentProgressById: {
          ...prev.studentProgressById,
          [prev.activeStudentId]: nextProgress,
        },
      };
    });
    setStudentTab('learning');
    setStudentFlow('session');
  };

  // Student workflow handlers
  const handleOpenJoinSession = () => {
    setStudentFlow('join');
  };

  const handleOpenLearningSession = (session: TeachingSession) => {
    setActiveSessionId(session.id);
    updateActiveStudentProgress((prev) => ({
      ...prev,
      lastViewedSessionId: session.id,
    }));
    setStudentTab('learning');
    setStudentFlow('session');
  };

  const handleOpenSessionWithPerspective = (
    session: TeachingSession,
    perspective: PerspectiveMode
  ) => {
    setActiveSessionId(session.id);
    updateActiveStudentProgress((prev) => ({
      ...prev,
      lastViewedSessionId: session.id,
      preferredPerspective: perspective,
      sessionRevision: {
        ...prev.sessionRevision,
        [session.id]: markPerspectiveVisited(
          prev.sessionRevision[session.id],
          session.id,
          perspective
        ),
      },
    }));
    setStudentTab('learning');
    setStudentFlow('session');
  };

  const handleChangePerspective = (mode: PerspectiveMode) => {
    updateActiveStudentProgress((prev) => {
      const targetSessionId =
        studentFlow === 'session' && activeSessionId
          ? activeSessionId
          : prev.lastViewedSessionId;
      return {
        ...prev,
        preferredPerspective: mode,
        sessionRevision: targetSessionId
          ? {
              ...prev.sessionRevision,
              [targetSessionId]: markPerspectiveVisited(
                prev.sessionRevision[targetSessionId],
                targetSessionId,
                mode
              ),
            }
          : prev.sessionRevision,
      };
    });
  };

  const handleToggleCompleted = (sessionId: string) => {
    updateActiveStudentProgress((prev) => {
      const exists = prev.completedSessionIds.includes(sessionId);
      const completedSessionIds = exists
        ? prev.completedSessionIds.filter((id) => id !== sessionId)
        : [...prev.completedSessionIds, sessionId];
      return {
        ...prev,
        completedSessionIds,
      };
    });
  };

  const handleAppendAssistantMessages = (
    sessionId: string,
    messages: AssistantMessage[]
  ) => {
    updateActiveStudentProgress((prev) => ({
      ...prev,
      assistantHistory: {
        ...prev.assistantHistory,
        [sessionId]: [...(prev.assistantHistory[sessionId] ?? []), ...messages],
      },
    }));
  };

  const handleClearAssistantMessages = (sessionId: string) => {
    updateActiveStudentProgress((prev) => {
      const nextHistory = { ...prev.assistantHistory };
      delete nextHistory[sessionId];
      return {
        ...prev,
        assistantHistory: nextHistory,
      };
    });
  };

  const handleRateFlashcard = (
    cardId: string,
    status: 'mastered' | 'review'
  ) => {
    updateActiveStudentProgress((prev) => {
      const mastered = new Set(prev.masteredFlashcardIds);
      const reviewAgain = new Set(prev.reviewAgainFlashcardIds);
      if (status === 'mastered') {
        mastered.add(cardId);
        reviewAgain.delete(cardId);
      } else {
        reviewAgain.add(cardId);
        mastered.delete(cardId);
      }
      return {
        ...prev,
        masteredFlashcardIds: Array.from(mastered),
        reviewAgainFlashcardIds: Array.from(reviewAgain),
      };
    });
  };

  const handleSaveQuizScore = (
    sessionId: string,
    correct: number,
    total: number,
    answers: Record<string, number>
  ) => {
    const session = state.sessions.find((s) => s.id === sessionId);
    updateActiveStudentProgress((prev) => ({
      ...prev,
      quizScores: {
        ...prev.quizScores,
        [sessionId]: { correct, total },
      },
      sessionRevision: session
        ? {
            ...prev.sessionRevision,
            [sessionId]: recordQuizSubmission(
              prev.sessionRevision[sessionId],
              session,
              answers
            ),
          }
        : prev.sessionRevision,
    }));
  };

  const handleRecordAdaptiveAttempt = (
    session: TeachingSession,
    question: AdaptiveQuestion,
    correct: boolean,
    studentResponse: string
  ) => {
    updateActiveStudentProgress((prev) => ({
      ...prev,
      sessionRevision: {
        ...prev.sessionRevision,
        [session.id]: recordQuestionAttempt(
          prev.sessionRevision[session.id],
          session,
          question,
          correct,
          studentResponse
        ),
      },
    }));
  };

  const handleGoToRevision = (sessionId?: string) => {
    setRevisionSessionId(sessionId);
    setStudentTab('revision');
    setStudentFlow('dashboard');
  };

  const handleResetDemo = () => {
    clearPendingAudio();
    const fresh = createInitialState();
    setState(fresh);
    setDoctorTab('home');
    setDoctorFlow('dashboard');
    setStudentTab('home');
    setStudentFlow('dashboard');
    setActiveSessionId(null);
    setRevisionSessionId(undefined);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors.
    }
  };

  // Compute header title, breadcrumb & primary CTA
  let pageTitle = 'Dashboard';
  let breadcrumb = 'WardLearn / Doctor';
  let headerAction = null;

  if (state.role === 'doctor') {
    if (doctorFlow === 'setup') {
      pageTitle = 'New teaching session';
      breadcrumb = 'Doctor / Session Setup';
    } else if (doctorFlow === 'recording') {
      pageTitle = 'Capture teaching audio';
      breadcrumb = 'Doctor / Audio Capture';
    } else if (doctorFlow === 'processing') {
      pageTitle = 'Transcribing & organizing';
      breadcrumb = 'Doctor / Gemini Processing';
    } else if (doctorFlow === 'review') {
      pageTitle = 'Review teaching material';
      breadcrumb = 'Doctor / Educator Review';
    } else if (doctorFlow === 'share') {
      pageTitle = 'Share session';
      breadcrumb = 'Doctor / Sharing Code';
    } else if (doctorTab === 'sessions') {
      pageTitle = 'Sessions';
      breadcrumb = 'Doctor / Library';
      headerAction = (
        <button
          type="button"
          onClick={openSessionSetup}
          className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Mic className="h-3.5 w-3.5" />
          Start Teaching Session
        </button>
      );
    } else if (doctorTab === 'students') {
      pageTitle = 'Students';
      breadcrumb = 'Doctor / Cohort';
    } else if (doctorTab === 'profile') {
      pageTitle = 'Profile';
      breadcrumb = 'Doctor / Account';
    } else {
      pageTitle = 'Educator dashboard';
      breadcrumb = 'Doctor / Home';
      headerAction = (
        <button
          type="button"
          onClick={openSessionSetup}
          className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Mic className="h-3.5 w-3.5" />
          Start Teaching Session
        </button>
      );
    }
  } else {
    if (studentFlow === 'join') {
      pageTitle = 'Join session';
      breadcrumb = 'Student / Enter Code';
    } else if (studentFlow === 'session' && activeSession) {
      pageTitle = activeSession.department;
      breadcrumb = `Student / Learning / ${activeSession.shareCode ?? 'Session'}`;
    } else if (studentTab === 'learning') {
      pageTitle = 'Learning';
      breadcrumb = 'Student / Approved Sessions';
      headerAction = (
        <button
          type="button"
          onClick={handleOpenJoinSession}
          className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Join Session
        </button>
      );
    } else if (studentTab === 'revision') {
      pageTitle = 'Revision';
      breadcrumb = 'Student / Flashcards & Quizzes';
    } else if (studentTab === 'profile') {
      pageTitle = 'Profile';
      breadcrumb = 'Student / Preferences';
    } else {
      pageTitle = 'Student dashboard';
      breadcrumb = 'Student / Home';
      headerAction = (
        <button
          type="button"
          onClick={handleOpenJoinSession}
          className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Join Session
        </button>
      );
    }
  }

  return (
    <AppShell
      role={state.role}
      onRoleChange={handleRoleChange}
      activeTab={state.role === 'doctor' ? doctorTab : studentTab}
      onSelectTab={handleSelectTab}
      pageTitle={pageTitle}
      breadcrumb={breadcrumb}
      headerAction={headerAction}
      studentName={activeStudent.name}
    >
      {state.role === 'doctor' ? (
        <>
          {doctorFlow === 'setup' && (
            <SessionSetup
              onBack={() => setDoctorFlow('dashboard')}
              onStartDemoSession={handleStartDemoSession}
            />
          )}

          {doctorFlow === 'recording' && (
            <TeachingSessionRecorder
              topic={pendingConfig.topic}
              department={pendingConfig.department}
              audience={pendingConfig.audience}
              onAudioCaptured={handleAudioCaptured}
              onCancel={() => {
                clearPendingAudio();
                setDoctorFlow('dashboard');
              }}
            />
          )}

          {doctorFlow === 'processing' && (
            <AIProcessingScreen
              topic={pendingConfig.topic}
              department={pendingConfig.department}
              audience={pendingConfig.audience}
              markers={pendingConfig.markers}
              pendingAudio={pendingAudio}
              onDeleteAudio={clearPendingAudio}
              onComplete={handleProcessingComplete}
              onBackToCapture={() => setDoctorFlow('recording')}
            />
          )}

          {doctorFlow === 'review' && activeSession && (
            <DoctorReview
              key={activeSession.id}
              session={activeSession}
              ephemeralAudioUrl={
                activeSession.audioSourceType === 'microphone' ||
                activeSession.audioSourceType === 'upload'
                  ? pendingAudio?.objectUrl ?? null
                  : null
              }
              onDeleteAudio={clearPendingAudio}
              onBack={() => {
                clearPendingAudio();
                setDoctorFlow('dashboard');
              }}
              onSaveDraft={handleSaveDraft}
              onApproveAndShare={handleApproveAndShare}
            />
          )}

          {doctorFlow === 'share' && activeSession && (
            <ShareSession
              session={activeSession}
              onBackToDashboard={() => setDoctorFlow('dashboard')}
              onPreviewAsStudent={handlePreviewAsStudent}
            />
          )}

          {doctorFlow === 'dashboard' && doctorTab === 'home' && (
            <DoctorDashboard
              sessions={state.sessions}
              onStartSession={openSessionSetup}
              onReviewSession={handleReviewExistingSession}
              onShareSession={handleViewShareSession}
              onViewAllSessions={() => setDoctorTab('sessions')}
            />
          )}

          {doctorFlow === 'dashboard' && doctorTab === 'sessions' && (
            <DoctorSessions
              sessions={state.sessions}
              onStartSession={openSessionSetup}
              onReviewSession={handleReviewExistingSession}
              onShareSession={handleViewShareSession}
            />
          )}

          {doctorFlow === 'dashboard' && doctorTab === 'students' && (
            <DoctorStudents />
          )}

          {doctorFlow === 'dashboard' && doctorTab === 'profile' && (
            <ProfileView
              role="doctor"
              preferredPerspective={currentProgress.preferredPerspective}
              onChangePerspective={handleChangePerspective}
              onSwitchRole={handleRoleChange}
              onResetDemo={handleResetDemo}
            />
          )}
        </>
      ) : (
        <>
          {studentFlow === 'join' && (
            <JoinSessionView
              sessions={state.sessions}
              onBack={() => setStudentFlow('dashboard')}
              onJoinSuccess={handleOpenLearningSession}
            />
          )}

          {studentFlow === 'session' && activeSession && (
            <LearningSessionView
              session={activeSession}
              preferredPerspective={currentProgress.preferredPerspective}
              onChangePerspective={handleChangePerspective}
              isCompleted={currentProgress.completedSessionIds.includes(
                activeSession.id
              )}
              onMarkCompleted={handleToggleCompleted}
              assistantMessages={
                currentProgress.assistantHistory[activeSession.id] ?? []
              }
              onAppendAssistantMessages={handleAppendAssistantMessages}
              onClearAssistantMessages={handleClearAssistantMessages}
              revisionProgress={currentProgress.sessionRevision[activeSession.id]}
              onBack={() => {
                setStudentFlow('dashboard');
                setStudentTab('learning');
              }}
              onGoToRevision={handleGoToRevision}
            />
          )}

          {studentFlow === 'dashboard' && studentTab === 'home' && (
            <StudentDashboard
              sessions={state.sessions}
              progress={currentProgress}
              studentName={activeStudent.name}
              onJoinSession={handleOpenJoinSession}
              onOpenSession={handleOpenLearningSession}
              onOpenRevision={() => handleGoToRevision()}
            />
          )}

          {studentFlow === 'dashboard' && studentTab === 'learning' && (
            <StudentLearningLibrary
              sessions={state.sessions}
              completedSessionIds={currentProgress.completedSessionIds}
              onJoinSession={handleOpenJoinSession}
              onOpenSession={handleOpenLearningSession}
            />
          )}

          {studentFlow === 'dashboard' && studentTab === 'revision' && (
            <StudentRevision
              sessions={state.sessions}
              progress={currentProgress}
              students={DEMO_STUDENTS}
              activeStudentId={activeStudent.id}
              onSelectStudent={handleSelectStudent}
              initialSessionId={revisionSessionId}
              onRateFlashcard={handleRateFlashcard}
              onSaveQuizScore={handleSaveQuizScore}
              onRecordAdaptiveAttempt={handleRecordAdaptiveAttempt}
              onOpenPerspective={handleOpenSessionWithPerspective}
            />
          )}

          {studentFlow === 'dashboard' && studentTab === 'profile' && (
            <ProfileView
              role="student"
              preferredPerspective={currentProgress.preferredPerspective}
              onChangePerspective={handleChangePerspective}
              onSwitchRole={handleRoleChange}
              onResetDemo={handleResetDemo}
              students={DEMO_STUDENTS}
              activeStudentId={activeStudent.id}
              onSelectStudent={handleSelectStudent}
            />
          )}
        </>
      )}
    </AppShell>
  );
}
