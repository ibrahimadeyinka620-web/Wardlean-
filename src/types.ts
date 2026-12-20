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

export interface StudentProgressState {
  completedSessionIds: string[];
  lastViewedSessionId: string;
  masteredFlashcardIds: string[];
  reviewAgainFlashcardIds: string[];
  quizScores: Record<string, { correct: number; total: number }>;
  preferredPerspective: PerspectiveMode;
  assistantHistory: Record<string, AssistantMessage[]>;
}

export interface WardLearnState {
  role: UserRole;
  sessions: TeachingSession[];
  progress: StudentProgressState;
}
