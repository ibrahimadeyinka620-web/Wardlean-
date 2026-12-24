export type UserRole = 'doctor' | 'student';

export type DoctorNavTab = 'home' | 'sessions' | 'students' | 'profile';
export type StudentNavTab = 'home' | 'learning' | 'revision' | 'profile';

export type DoctorFlowView =
  | 'dashboard'
  | 'setup'
  | 'recording'
  | 'processing'
  | 'review'
  | 'share';

export type StudentFlowView =
  | 'dashboard'
  | 'join'
  | 'session';

export type SessionStatus = 'awaiting_review' | 'shared';

export type AudienceType =
  | 'Medical & Engineering'
  | 'Medical Students'
  | 'Engineering Students';

export type PerspectiveMode = 'common' | 'medical' | 'engineering';

export type LearningSectionTab =
  | 'overview'
  | 'notes'
  | 'concepts'
  | 'terminology'
  | 'questions';

export type ReviewSectionKey =
  | 'summary'
  | 'transcript'
  | 'teachingPoints'
  | 'terminology'
  | 'questions';

export interface TranscriptLine {
  id: string;
  speaker: string;
  timestamp: string;
  text: string;
}

export interface TermItem {
  id: string;
  term: string;
  definition: string;
  context: string;
  lens: 'common' | 'medical' | 'engineering';
}

export interface QuestionItem {
  id: string;
  question: string;
  answer: string;
  askedBy: 'Medical Student' | 'Engineering Student' | 'Educator Prompt';
}

export interface PerspectiveBlock {
  title: string;
  focusLabel: string;
  summary: string;
  principles: string[];
  aiNote: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  category: 'Clinical' | 'Engineering' | 'Foundational';
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  category: 'Clinical' | 'Engineering' | 'Foundational';
}

export interface TeachingSession {
  id: string;
  title: string;
  department: string;
  audience: AudienceType;
  educatorName: string;
  educatorRole: string;
  dateLabel: string;
  durationSeconds: number;
  status: SessionStatus;
  shareCode?: string;
  learnersReached: number;
  imageUrl?: string;
  imageAlt?: string;
  summary: string;
  transcript: TranscriptLine[];
  teachingPoints: string[];
  terminology: TermItem[];
  questions: QuestionItem[];
  removedSections: ReviewSectionKey[];
  commonFoundation: {
    overview: string;
    keyConcepts: string[];
  };
  medicalPerspective: PerspectiveBlock;
  engineeringPerspective: PerspectiveBlock;
  flashcards: FlashcardItem[];
  quiz: QuizQuestion[];
  audioSourceType?: 'microphone' | 'upload' | 'demo';
  uncertainNotes?: string[];
  transcriptionModel?: string;
}

export interface PendingAudioCapture {
  blob: Blob;
  mimeType: string;
  fileName: string;
  sourceType: 'microphone' | 'upload';
  durationSeconds: number;
  objectUrl: string;
}

export interface CohortStudent {
  id: string;
  name: string;
  track: 'Medical' | 'Engineering' | 'Dual Track';
  yearLabel: string;
  sessionsCompleted: number;
  totalSessions: number;
  flashcardsMastered: number;
  avgQuizPercent: number;
  lastActive: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestampLabel: string;
  coveredInSession?: boolean;
  additionalExplanation?: string | null;
  groundedSources?: string[];
  perspective?: PerspectiveMode;
  model?: string;
  simulated?: boolean;
  sourceLabel?: string;
}

export interface DemoStudentProfile {
  id: string;
  name: string;
  track: 'Medical' | 'Engineering' | 'Dual Track';
  yearLabel: string;
  avatarInitials: string;
  preferredPerspective: PerspectiveMode;
}

export type AdaptiveQuestionType =
  | 'mcq'
  | 'short_answer'
  | 'understanding'
  | 'clinical_reasoning';

export type TopicStatus = 'not_started' | 'practicing' | 'needs_revision' | 'mastered';

export interface SessionTopic {
  id: string;
  name: string;
  shortGapHint: string;
  sourceSection: string;
  category: 'Foundational' | 'Clinical' | 'Engineering';
  perspective: PerspectiveMode;
}

export interface AdaptiveQuestion {
  id: string;
  sessionId: string;
  topicId: string;
  topicName: string;
  type: AdaptiveQuestionType;
  category: 'Foundational' | 'Clinical' | 'Engineering';
  sourceSection: string;
  prompt: string;
  options?: string[];
  correctIndex?: number;
  acceptedKeywords?: string[];
  referenceAnswer: string;
  explanation: string;
  disclaimerNote?: string;
}

export interface AdaptiveQuestionAttempt {
  id: string;
  questionId: string;
  topicId: string;
  type: AdaptiveQuestionType;
  correct: boolean;
  timestamp: string;
  studentResponse: string;
}

export interface TopicMasteryState {
  topicId: string;
  topicName: string;
  sourceSection: string;
  category: 'Foundational' | 'Clinical' | 'Engineering';
  attempts: number;
  correct: number;
  incorrect: number;
  consecutiveCorrect: number;
  missedQuestionIds: string[];
  lastOutcome: 'correct' | 'incorrect';
  lastAttemptAt: string;
}

export interface SessionRevisionProgress {
  sessionId: string;
  quizAttempts: number;
  totalAnswered: number;
  correctAnswers: number;
  incorrectAnswers: number;
  topics: Record<string, TopicMasteryState>;
  missedQuestionIds: string[];
  recentAttempts: AdaptiveQuestionAttempt[];
  visitedPerspectives: PerspectiveMode[];
  lastPracticedAt?: string;
}

export interface RevisionRecommendation {
  id: string;
  title: string;
  reason: string;
  actionType:
    | 'practice_topic'
    | 'retake_missed'
    | 'open_perspective'
    | 'open_flashcards'
    | 'start_quiz';
  actionLabel: string;
  topicId?: string;
  perspective?: PerspectiveMode;
  priority: number;
}

export interface StudentProgressState {
  completedSessionIds: string[];
  lastViewedSessionId: string;
  masteredFlashcardIds: string[];
  reviewAgainFlashcardIds: string[];
  quizScores: Record<string, { correct: number; total: number }>;
  preferredPerspective: PerspectiveMode;
  assistantHistory: Record<string, AssistantMessage[]>;
  sessionRevision: Record<string, SessionRevisionProgress>;
}

export interface WardLearnState {
  role: UserRole;
  activeStudentId: string;
  sessions: TeachingSession[];
  progress: StudentProgressState;
  studentProgressById: Record<string, StudentProgressState>;
}
