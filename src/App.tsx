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
import { createInitialState } from './data/demoData';
import type {
  AssistantMessage,
  AudienceType,
  DoctorFlowView,
  DoctorNavTab,
  PerspectiveMode,
  StudentFlowView,
  StudentNavTab,
  TeachingSession,
  UserRole,
  WardLearnState,
} from './types';
import { buildDraftSessionContent, generateSessionCode } from './utils/workflow';

const STORAGE_KEY = 'wardlearn_demo_state_v1';

function loadInitialState(): WardLearnState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as WardLearnState;
    if (!parsed || !Array.isArray(parsed.sessions) || !parsed.progress) {
      return createInitialState();
    }
    return parsed;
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
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [revisionSessionId, setRevisionSessionId] = useState<string | undefined>(
    undefined
  );

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted browsers.
    }
  }, [state]);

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
    setDoctorTab('home');
    setDoctorFlow('setup');
  };

  const handleStartDemoSession = (config: {
    topic: string;
    department: string;
    audience: AudienceType;
  }) => {
    setPendingConfig({ ...config, durationSeconds: 0, markers: [] });
    setDoctorFlow('recording');
  };

  const handleEndDemoSession = (durationSeconds: number, markers: string[]) => {
    setPendingConfig((prev) => ({ ...prev, durationSeconds, markers }));
    setDoctorFlow('processing');
  };

  const handleProcessingComplete = useCallback(() => {
    const newDraft = buildDraftSessionContent({
      topic: pendingConfig.topic,
      department: pendingConfig.department,
      audience: pendingConfig.audience,
      durationSeconds: pendingConfig.durationSeconds,
      markers: pendingConfig.markers,
    });
    setState((prev) => ({
      ...prev,
      sessions: [newDraft, ...prev.sessions],
    }));
    setActiveSessionId(newDraft.id);
    setDoctorFlow('review');
  }, [pendingConfig]);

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
    setActiveSessionId(resolvedSessionId);
    setDoctorFlow('share');
  };

  const handleViewShareSession = (session: TeachingSession) => {
    setActiveSessionId(session.id);
    setDoctorTab('home');
    setDoctorFlow('share');
  };

  const handlePreviewAsStudent = (session: TeachingSession) => {
    setActiveSessionId(session.id);
    setState((prev) => ({
      ...prev,
      role: 'student',
      progress: {
        ...prev.progress,
        lastViewedSessionId: session.id,
      },
    }));
    setStudentTab('learning');
    setStudentFlow('session');
  };

  // Student workflow handlers
  const handleOpenJoinSession = () => {
    setStudentFlow('join');
  };

  const handleOpenLearningSession = (session: TeachingSession) => {
    setActiveSessionId(session.id);
    setState((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        lastViewedSessionId: session.id,
      },
    }));
    setStudentTab('learning');
    setStudentFlow('session');
  };

  const handleChangePerspective = (mode: PerspectiveMode) => {
    setState((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        preferredPerspective: mode,
      },
    }));
  };

  const handleToggleCompleted = (sessionId: string) => {
    setState((prev) => {
      const exists = prev.progress.completedSessionIds.includes(sessionId);
      const completedSessionIds = exists
        ? prev.progress.completedSessionIds.filter((id) => id !== sessionId)
        : [...prev.progress.completedSessionIds, sessionId];
      return {
        ...prev,
        progress: {
          ...prev.progress,
          completedSessionIds,
        },
      };
    });
  };

  const handleAppendAssistantMessages = (
    sessionId: string,
    messages: AssistantMessage[]
  ) => {
    setState((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        assistantHistory: {
          ...prev.progress.assistantHistory,
          [sessionId]: [
            ...(prev.progress.assistantHistory[sessionId] ?? []),
            ...messages,
          ],
        },
      },
    }));
  };

  const handleClearAssistantMessages = (sessionId: string) => {
    setState((prev) => {
      const nextHistory = { ...prev.progress.assistantHistory };
      delete nextHistory[sessionId];
      return {
        ...prev,
        progress: {
          ...prev.progress,
          assistantHistory: nextHistory,
        },
      };
    });
  };

  const handleRateFlashcard = (
    cardId: string,
    status: 'mastered' | 'review'
  ) => {
    setState((prev) => {
      const mastered = new Set(prev.progress.masteredFlashcardIds);
      const reviewAgain = new Set(prev.progress.reviewAgainFlashcardIds);
      if (status === 'mastered') {
        mastered.add(cardId);
        reviewAgain.delete(cardId);
      } else {
        reviewAgain.add(cardId);
        mastered.delete(cardId);
      }
      return {
        ...prev,
        progress: {
          ...prev.progress,
          masteredFlashcardIds: Array.from(mastered),
          reviewAgainFlashcardIds: Array.from(reviewAgain),
        },
      };
    });
  };

  const handleSaveQuizScore = (
    sessionId: string,
    correct: number,
    total: number
  ) => {
    setState((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        quizScores: {
          ...prev.progress.quizScores,
          [sessionId]: { correct, total },
        },
      },
    }));
  };

  const handleGoToRevision = (sessionId?: string) => {
    setRevisionSessionId(sessionId);
    setStudentTab('revision');
    setStudentFlow('dashboard');
  };

  const handleResetDemo = () => {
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
      pageTitle = 'Demo teaching session';
      breadcrumb = 'Doctor / Recording (Simulated)';
    } else if (doctorFlow === 'processing') {
      pageTitle = 'Organizing session';
      breadcrumb = 'Doctor / AI Processing (Simulated)';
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
              onEndSession={handleEndDemoSession}
              onCancel={() => setDoctorFlow('dashboard')}
            />
          )}

          {doctorFlow === 'processing' && (
            <AIProcessingScreen
              topic={pendingConfig.topic}
              department={pendingConfig.department}
              onComplete={handleProcessingComplete}
            />
          )}

          {doctorFlow === 'review' && activeSession && (
            <DoctorReview
              session={activeSession}
              onBack={() => setDoctorFlow('dashboard')}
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
              preferredPerspective={state.progress.preferredPerspective}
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
              preferredPerspective={state.progress.preferredPerspective}
              onChangePerspective={handleChangePerspective}
              isCompleted={state.progress.completedSessionIds.includes(
                activeSession.id
              )}
              onMarkCompleted={handleToggleCompleted}
              assistantMessages={
                state.progress.assistantHistory[activeSession.id] ?? []
              }
              onAppendAssistantMessages={handleAppendAssistantMessages}
              onClearAssistantMessages={handleClearAssistantMessages}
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
              progress={state.progress}
              onJoinSession={handleOpenJoinSession}
              onOpenSession={handleOpenLearningSession}
              onOpenRevision={() => handleGoToRevision()}
            />
          )}

          {studentFlow === 'dashboard' && studentTab === 'learning' && (
            <StudentLearningLibrary
              sessions={state.sessions}
              completedSessionIds={state.progress.completedSessionIds}
              onJoinSession={handleOpenJoinSession}
              onOpenSession={handleOpenLearningSession}
            />
          )}

          {studentFlow === 'dashboard' && studentTab === 'revision' && (
            <StudentRevision
              sessions={state.sessions}
              progress={state.progress}
              initialSessionId={revisionSessionId}
              onRateFlashcard={handleRateFlashcard}
              onSaveQuizScore={handleSaveQuizScore}
            />
          )}

          {studentFlow === 'dashboard' && studentTab === 'profile' && (
            <ProfileView
              role="student"
              preferredPerspective={state.progress.preferredPerspective}
              onChangePerspective={handleChangePerspective}
              onSwitchRole={handleRoleChange}
              onResetDemo={handleResetDemo}
            />
          )}
        </>
      )}
    </AppShell>
  );
}
