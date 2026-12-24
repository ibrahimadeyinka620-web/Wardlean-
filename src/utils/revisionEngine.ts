import type {
  AdaptiveQuestion,
  PerspectiveMode,
  RevisionRecommendation,
  SessionRevisionProgress,
  SessionTopic,
  TeachingSession,
  TopicMasteryState,
  TopicStatus,
} from '../types';

export const MAX_RECENT_ATTEMPTS = 30;

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'when',
  'where',
  'than',
  'then',
  'they',
  'them',
  'their',
  'such',
  'more',
  'most',
  'also',
  'over',
  'under',
  'between',
  'through',
  'without',
  'during',
  'after',
  'before',
  'rather',
  'while',
  'about',
  'which',
  'whose',
  'used',
  'using',
  'allows',
  'helps',
  'have',
  'been',
  'being',
  'its',
  'are',
  'was',
  'were',
  'can',
  'not',
  'all',
  'one',
  'two',
]);

export function createEmptySessionRevision(
  sessionId: string
): SessionRevisionProgress {
  return {
    sessionId,
    quizAttempts: 0,
    totalAnswered: 0,
    correctAnswers: 0,
    incorrectAnswers: 0,
    topics: {},
    missedQuestionIds: [],
    recentAttempts: [],
    visitedPerspectives: ['common'],
  };
}

function categoryToPerspective(
  category: 'Foundational' | 'Clinical' | 'Engineering'
): PerspectiveMode {
  if (category === 'Clinical') return 'medical';
  if (category === 'Engineering') return 'engineering';
  return 'common';
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

/**
 * Extracts stable, readable session topics derived purely from doctor-approved
 * content so MCQ, short-answer, understanding, and clinical reasoning questions
 * aggregate reliably onto the same topics.
 */
export function buildSessionTopics(session: TeachingSession): SessionTopic[] {
  const removed = new Set(session.removedSections ?? []);
  const topics: SessionTopic[] = [];

  const foundationalLabel =
    session.id === 'session-ortho-4082'
      ? 'Fixed-Angle Locking Mechanics'
      : session.id === 'session-cardio-6120'
        ? 'Valve Structure & Delivery Basics'
        : session.id === 'session-niv-draft'
          ? 'Airway Support Fundamentals'
          : session.id === 'session-surgery-8405'
            ? 'Tissue Closure Fundamentals'
            : `Core Concepts: ${session.title}`;

  const clinicalLabel =
    session.id === 'session-ortho-4082'
      ? 'Clinical Assessment & Joint Alignment'
      : session.id === 'session-cardio-6120'
        ? 'Hemodynamics & Pressure Gradients'
        : session.id === 'session-niv-draft'
          ? 'Bedside Support & Synchrony'
          : session.id === 'session-surgery-8405'
            ? 'Wound Tension & Tissue Handling'
            : session.medicalPerspective.title;

  const engineeringLabel =
    session.id === 'session-ortho-4082'
      ? 'Stress Shielding & Alloy Stiffness'
      : session.id === 'session-cardio-6120'
        ? 'Nitinol Frames & Sealing Mechanics'
        : session.id === 'session-niv-draft'
          ? 'Flow Sensing & Leak Compensation'
          : session.id === 'session-surgery-8405'
            ? 'Polymer Hydrolysis & Friction'
            : session.engineeringPerspective.title;

  topics.push({
    id: `${session.id}-topic-foundational`,
    name: foundationalLabel,
    shortGapHint:
      session.commonFoundation.keyConcepts[0] ??
      'Review the core foundational relationship between clinical goals and device behavior.',
    sourceSection: 'Common Foundation',
    category: 'Foundational',
    perspective: 'common',
  });

  topics.push({
    id: `${session.id}-topic-clinical`,
    name: clinicalLabel,
    shortGapHint:
      session.medicalPerspective.principles[0] ??
      'Revisit the doctor-approved medical perspective and bedside priorities.',
    sourceSection: 'Medical Perspective',
    category: 'Clinical',
    perspective: 'medical',
  });

  topics.push({
    id: `${session.id}-topic-engineering`,
    name: engineeringLabel,
    shortGapHint:
      session.engineeringPerspective.principles[0] ??
      'Revisit the engineering principles linked to this teaching session.',
    sourceSection: 'Engineering Perspective',
    category: 'Engineering',
    perspective: 'engineering',
  });

  // Include approved terminology topic when terms are present and not removed
  if (!removed.has('terminology') && session.terminology.length > 0) {
    topics.push({
      id: `${session.id}-topic-terminology`,
      name: 'Approved Terminology',
      shortGapHint: `Review definitions for ${session.terminology
        .slice(0, 2)
        .map((t) => t.term)
        .join(' and ')}.`,
      sourceSection: 'Approved Terminology',
      category: 'Foundational',
      perspective: 'common',
    });
  }

  return topics;
}

export function resolveTopicForCategory(
  session: TeachingSession,
  category: 'Foundational' | 'Clinical' | 'Engineering'
): SessionTopic {
  const topics = buildSessionTopics(session);
  const match = topics.find((t) => t.category === category);
  return match ?? topics[0];
}

export function extractKeywords(text: string, maxKeywords = 5): string[] {
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, ''))
    .filter((t) => t.length >= 4 && !STOP_WORDS.has(t));

  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of rawTokens) {
    if (!seen.has(token)) {
      seen.add(token);
      result.push(token);
    }
    if (result.length >= maxKeywords) break;
  }
  return result;
}

/**
 * Evaluates a short-answer response strictly against keywords drawn from the
 * doctor-approved definition / reference answer. Never invents external facts.
 */
export function evaluateShortAnswer(
  response: string,
  acceptedKeywords: string[]
): {
  correct: boolean;
  matchedKeywords: string[];
  missedKeywords: string[];
} {
  const cleaned = response.trim().toLowerCase();
  if (!cleaned || acceptedKeywords.length === 0) {
    return {
      correct: false,
      matchedKeywords: [],
      missedKeywords: acceptedKeywords,
    };
  }

  const matchedKeywords: string[] = [];
  const missedKeywords: string[] = [];

  for (const kw of acceptedKeywords) {
    const normalized = kw.toLowerCase();
    // Accept prefix match on 5+ char stems (e.g. "align" matches "alignment")
    const stem = normalized.length >= 5 ? normalized.slice(0, normalized.length - 1) : normalized;
    if (cleaned.includes(normalized) || (stem.length >= 4 && cleaned.includes(stem))) {
      matchedKeywords.push(kw);
    } else {
      missedKeywords.push(kw);
    }
  }

  const minMatches = Math.min(2, acceptedKeywords.length);
  const ratio = matchedKeywords.length / acceptedKeywords.length;
  return {
    correct: matchedKeywords.length >= minMatches || ratio >= 0.4,
    matchedKeywords,
    missedKeywords,
  };
}

function buildDistractors(
  correctText: string,
  pool: string[],
  fallbacks: string[]
): string[] {
  const chosen: string[] = [];
  const normalizedCorrect = correctText.trim().toLowerCase();

  for (const candidate of [...pool, ...fallbacks]) {
    const clean = candidate.trim();
    if (
      clean &&
      clean.toLowerCase() !== normalizedCorrect &&
      !chosen.some((c) => c.toLowerCase() === clean.toLowerCase())
    ) {
      chosen.push(clean);
    }
    if (chosen.length === 2) break;
  }

  return chosen;
}

/**
 * Generates adaptive revision questions strictly from doctor-approved session
 * content across all four requested formats: MCQ, Short-Answer, Understanding,
 * and Clinical Reasoning. Excludes any sections removed by the educator.
 */
export function generateAdaptiveQuestions(
  session: TeachingSession
): AdaptiveQuestion[] {
  const removed = new Set(session.removedSections ?? []);
  const topics = buildSessionTopics(session);
  const foundationalTopic =
    topics.find((t) => t.category === 'Foundational') ?? topics[0];
  const clinicalTopic =
    topics.find((t) => t.category === 'Clinical') ?? topics[0];
  const engineeringTopic =
    topics.find((t) => t.category === 'Engineering') ?? topics[0];
  const terminologyTopic = topics.find((t) => t.id.endsWith('-terminology'));

  const questions: AdaptiveQuestion[] = [];

  // 1. Multiple-choice questions from the approved session quiz
  for (const q of session.quiz) {
    const topic = resolveTopicForCategory(session, q.category);
    questions.push({
      id: `adapt-mcq-${q.id}`,
      sessionId: session.id,
      topicId: topic.id,
      topicName: topic.name,
      type: 'mcq',
      category: q.category,
      sourceSection:
        q.category === 'Clinical'
          ? 'Medical Perspective'
          : q.category === 'Engineering'
            ? 'Engineering Perspective'
            : 'Common Foundation',
      prompt: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      referenceAnswer: q.options[q.correctIndex] ?? '',
      explanation: q.explanation,
    });
  }

  // 2. Understanding-based questions from approved common foundation / teaching points
  if (!removed.has('teachingPoints') && session.teachingPoints.length > 0) {
    const primaryPoint = session.teachingPoints[0];
    const distractors = buildDistractors(
      primaryPoint,
      [],
      [
        'Skip foundational biology and rely only on device appearance.',
        'Ignore session goals because all cases share identical constraints.',
      ]
    );
    const options = [primaryPoint, ...distractors];
    questions.push({
      id: `adapt-under-${session.id}-tp0`,
      sessionId: session.id,
      topicId: foundationalTopic.id,
      topicName: foundationalTopic.name,
      type: 'understanding',
      category: 'Foundational',
      sourceSection: 'Key Teaching Points',
      prompt: `Which takeaway best reflects the doctor-approved teaching on ${foundationalTopic.name.toLowerCase()}?`,
      options,
      correctIndex: 0,
      referenceAnswer: primaryPoint,
      explanation: `In simple terms, this approved teaching point anchors the session: ${primaryPoint}`,
    });
  }

  // Engineering understanding question so engineering topic always has >= 2 items
  if (session.engineeringPerspective.principles.length > 0) {
    const engPrinciple =
      session.engineeringPerspective.principles[1] ??
      session.engineeringPerspective.principles[0];
    const engDistractors = buildDistractors(
      engPrinciple,
      [],
      [
        'Material properties have no effect on device behavior alongside living tissue.',
        'Maximizing rigidity unconditionally eliminates all mechanical failure modes.',
      ]
    );
    // Place correct answer at index 1 to avoid predictable option placement
    const options = [engDistractors[0], engPrinciple, engDistractors[1]];
    questions.push({
      id: `adapt-under-${session.id}-eng`,
      sessionId: session.id,
      topicId: engineeringTopic.id,
      topicName: engineeringTopic.name,
      type: 'understanding',
      category: 'Engineering',
      sourceSection: 'Engineering Perspective',
      prompt: `According to the approved engineering perspective, which statement accurately describes a key design trade-off in this session?`,
      options,
      correctIndex: 1,
      referenceAnswer: engPrinciple,
      explanation: `This engineering principle comes directly from the doctor-reviewed session notes: ${engPrinciple}`,
    });
  }

  // 3. Clinical reasoning questions from approved medical perspective & questions discussed
  if (session.medicalPerspective.principles.length > 0) {
    const medPrinciple = session.medicalPerspective.principles[0];
    const medDistractors = buildDistractors(
      medPrinciple,
      [],
      [
        'Bypass bedside assessment completely and rely solely on automated alerts.',
        'Select an intervention before reviewing anatomical context or safety checks.',
      ]
    );
    const options = [medDistractors[0], medDistractors[1], medPrinciple];
    questions.push({
      id: `adapt-clin-${session.id}-med0`,
      sessionId: session.id,
      topicId: clinicalTopic.id,
      topicName: clinicalTopic.name,
      type: 'clinical_reasoning',
      category: 'Clinical',
      sourceSection: 'Medical Perspective',
      prompt: `In an educational ward-round scenario for "${session.title}", which clinical reasoning step aligns with the approved teaching?`,
      options,
      correctIndex: 2,
      referenceAnswer: medPrinciple,
      explanation: `Based on the doctor-approved medical perspective: ${medPrinciple}`,
      disclaimerNote:
        'Educational reasoning only — not patient-specific diagnosis or treatment advice.',
    });
  }

  if (!removed.has('questions') && session.questions.length > 0) {
    const discussed = session.questions[0];
    const targetTopic =
      discussed.askedBy === 'Engineering Student' ? engineeringTopic : clinicalTopic;
    const distractors = buildDistractors(
      discussed.answer,
      [],
      [
        'There is no link between physical mechanics and biological outcomes in this topic.',
        'The educator advised memorizing numbers without understanding the mechanism.',
      ]
    );
    const options = [discussed.answer, distractors[0], distractors[1]];
    questions.push({
      id: `adapt-clin-${session.id}-q0`,
      sessionId: session.id,
      topicId: targetTopic.id,
      topicName: targetTopic.name,
      type: 'clinical_reasoning',
      category: targetTopic.category,
      sourceSection: 'Questions Discussed',
      prompt: `During the teaching round, a student asked: "${discussed.question}" Which response matches the approved answer?`,
      options,
      correctIndex: 0,
      referenceAnswer: discussed.answer,
      explanation: `From the approved Questions Discussed section: ${discussed.answer}`,
      disclaimerNote:
        'Educational reasoning only — grounded in the fictional demo session.',
    });
  }

  // 4. Short-answer questions from approved terminology (strictly excluding removed sections)
  if (!removed.has('terminology') && session.terminology.length > 0) {
    const selectedTerms = session.terminology.slice(0, 2);
    for (const term of selectedTerms) {
      const matchedTopic =
        term.lens === 'engineering'
          ? engineeringTopic
          : term.lens === 'medical'
            ? clinicalTopic
            : terminologyTopic ?? foundationalTopic;
      const keywords = extractKeywords(`${term.definition} ${term.context}`, 5);
      questions.push({
        id: `adapt-sa-${session.id}-${slugify(term.term)}`,
        sessionId: session.id,
        topicId: matchedTopic.id,
        topicName: matchedTopic.name,
        type: 'short_answer',
        category:
          term.lens === 'engineering'
            ? 'Engineering'
            : term.lens === 'medical'
              ? 'Clinical'
              : 'Foundational',
        sourceSection: 'Approved Terminology',
        prompt: `In your own words, briefly explain the approved term "${term.term}".`,
        acceptedKeywords: keywords,
        referenceAnswer: term.definition,
        explanation: `${term.term}: ${term.definition} (${term.context})`,
      });
    }
  }

  return questions;
}

/**
 * Computes honest topic status:
 * - Never labels a topic as mastered after a single correct answer.
 * - Flags repeated incorrect answers as 'needs_revision' (weak topic).
 */
export function getTopicStatus(state?: TopicMasteryState): TopicStatus {
  if (!state || state.attempts === 0) {
    return 'not_started';
  }
  const accuracy = state.correct / state.attempts;
  if (
    state.correct >= 2 &&
    state.consecutiveCorrect >= 2 &&
    accuracy >= 0.7
  ) {
    return 'mastered';
  }
  if (
    (state.incorrect >= 2 && state.consecutiveCorrect < 2) ||
    (state.attempts >= 2 && accuracy < 0.5)
  ) {
    return 'needs_revision';
  }
  return 'practicing';
}

export function recordQuestionAttempt(
  current: SessionRevisionProgress | undefined,
  session: TeachingSession,
  question: {
    id: string;
    topicId: string;
    topicName: string;
    sourceSection: string;
    category: 'Foundational' | 'Clinical' | 'Engineering';
    type: AdaptiveQuestion['type'];
  },
  correct: boolean,
  studentResponse: string,
  options?: { isQuizSubmission?: boolean; timestamp?: string }
): SessionRevisionProgress {
  const base = current ?? createEmptySessionRevision(session.id);
  const now = options?.timestamp ?? new Date().toISOString();

  const existingTopic: TopicMasteryState = base.topics[question.topicId] ?? {
    topicId: question.topicId,
    topicName: question.topicName,
    sourceSection: question.sourceSection,
    category: question.category,
    attempts: 0,
    correct: 0,
    incorrect: 0,
    consecutiveCorrect: 0,
    missedQuestionIds: [],
    lastOutcome: correct ? 'correct' : 'incorrect',
    lastAttemptAt: now,
  };

  const missedForTopic = new Set(existingTopic.missedQuestionIds);
  const missedGlobal = new Set(base.missedQuestionIds);

  if (correct) {
    missedForTopic.delete(question.id);
    missedGlobal.delete(question.id);
  } else {
    missedForTopic.add(question.id);
    missedGlobal.add(question.id);
  }

  const updatedTopic: TopicMasteryState = {
    ...existingTopic,
    topicName: question.topicName,
    sourceSection: question.sourceSection,
    attempts: existingTopic.attempts + 1,
    correct: existingTopic.correct + (correct ? 1 : 0),
    incorrect: existingTopic.incorrect + (correct ? 0 : 1),
    consecutiveCorrect: correct ? existingTopic.consecutiveCorrect + 1 : 0,
    missedQuestionIds: Array.from(missedForTopic),
    lastOutcome: correct ? 'correct' : 'incorrect',
    lastAttemptAt: now,
  };

  const newAttempt = {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    questionId: question.id,
    topicId: question.topicId,
    type: question.type,
    correct,
    timestamp: now,
    studentResponse: studentResponse.slice(0, 400),
  };

  return {
    ...base,
    quizAttempts: base.quizAttempts + (options?.isQuizSubmission ? 1 : 0),
    totalAnswered: base.totalAnswered + 1,
    correctAnswers: base.correctAnswers + (correct ? 1 : 0),
    incorrectAnswers: base.incorrectAnswers + (correct ? 0 : 1),
    topics: {
      ...base.topics,
      [question.topicId]: updatedTopic,
    },
    missedQuestionIds: Array.from(missedGlobal),
    recentAttempts: [newAttempt, ...base.recentAttempts].slice(
      0,
      MAX_RECENT_ATTEMPTS
    ),
    lastPracticedAt: now,
  };
}

/**
 * Records a full Session Quiz submission into the unified per-session progress
 * record so Session Quiz and Revise This Session stay in sync.
 */
export function recordQuizSubmission(
  current: SessionRevisionProgress | undefined,
  session: TeachingSession,
  answers: Record<string, number>,
  timestamp?: string
): SessionRevisionProgress {
  let updated: SessionRevisionProgress = {
    ...(current ?? createEmptySessionRevision(session.id)),
    quizAttempts: (current?.quizAttempts ?? 0) + 1,
  };

  for (const q of session.quiz) {
    if (typeof answers[q.id] !== 'number') continue;
    const topic = resolveTopicForCategory(session, q.category);
    const chosenIndex = answers[q.id];
    const correct = chosenIndex === q.correctIndex;
    updated = recordQuestionAttempt(
      updated,
      session,
      {
        id: `adapt-mcq-${q.id}`,
        topicId: topic.id,
        topicName: topic.name,
        sourceSection: topic.sourceSection,
        category: q.category,
        type: 'mcq',
      },
      correct,
      q.options[chosenIndex] ?? '',
      { timestamp }
    );
  }

  return updated;
}

export interface WeakTopicItem {
  topicId: string;
  topicName: string;
  sourceSection: string;
  category: 'Foundational' | 'Clinical' | 'Engineering';
  attempts: number;
  correct: number;
  incorrect: number;
  gapExplanation: string;
}

export function getWeakTopics(
  session: TeachingSession,
  progress?: SessionRevisionProgress
): WeakTopicItem[] {
  if (!progress) return [];
  const topicDefs = new Map(buildSessionTopics(session).map((t) => [t.id, t]));
  const weak: WeakTopicItem[] = [];

  for (const entry of Object.values(progress.topics)) {
    if (getTopicStatus(entry) !== 'needs_revision') continue;
    const def = topicDefs.get(entry.topicId);
    const gapHint =
      def?.shortGapHint ??
      'Review the doctor-approved explanation for this topic before trying again.';
    weak.push({
      topicId: entry.topicId,
      topicName: entry.topicName,
      sourceSection: entry.sourceSection,
      category: entry.category,
      attempts: entry.attempts,
      correct: entry.correct,
      incorrect: entry.incorrect,
      gapExplanation: `Missed ${entry.incorrect} of ${entry.attempts} attempts. ${gapHint}`,
    });
  }

  return weak.sort((a, b) => b.incorrect - a.incorrect);
}

export interface SessionProgressSummary {
  totalTopics: number;
  topicsPracticed: number;
  topicsMastered: number;
  topicsToStrengthen: number;
  quizAttempts: number;
  totalAnswered: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracyPercent: number;
  topicRows: Array<{
    topic: SessionTopic;
    status: TopicStatus;
    attempts: number;
    correct: number;
    incorrect: number;
    consecutiveCorrect: number;
  }>;
}

export function getSessionProgressSummary(
  session: TeachingSession,
  progress?: SessionRevisionProgress
): SessionProgressSummary {
  const topics = buildSessionTopics(session);
  let topicsPracticed = 0;
  let topicsMastered = 0;
  let topicsToStrengthen = 0;

  const topicRows = topics.map((topic) => {
    const entry = progress?.topics[topic.id];
    const status = getTopicStatus(entry);
    if (entry && entry.attempts > 0) topicsPracticed += 1;
    if (status === 'mastered') topicsMastered += 1;
    if (status === 'needs_revision') topicsToStrengthen += 1;
    return {
      topic,
      status,
      attempts: entry?.attempts ?? 0,
      correct: entry?.correct ?? 0,
      incorrect: entry?.incorrect ?? 0,
      consecutiveCorrect: entry?.consecutiveCorrect ?? 0,
    };
  });

  const totalAnswered = progress?.totalAnswered ?? 0;
  const correctAnswers = progress?.correctAnswers ?? 0;
  const incorrectAnswers = progress?.incorrectAnswers ?? 0;

  return {
    totalTopics: topics.length,
    topicsPracticed,
    topicsMastered,
    topicsToStrengthen,
    quizAttempts: progress?.quizAttempts ?? 0,
    totalAnswered,
    correctAnswers,
    incorrectAnswers,
    accuracyPercent:
      totalAnswered > 0 ? Math.round((correctAnswers / totalAnswered) * 100) : 0,
    topicRows,
  };
}

/**
 * Generates dynamic, progress-driven study recommendations for a specific
 * session based strictly on the student's actual attempt history.
 */
export function buildRecommendations(
  session: TeachingSession,
  progress: SessionRevisionProgress | undefined,
  masteredFlashcardIds: string[]
): RevisionRecommendation[] {
  const recs: RevisionRecommendation[] = [];
  const summary = getSessionProgressSummary(session, progress);
  const weakTopics = getWeakTopics(session, progress);
  const visitedPerspectives = new Set<PerspectiveMode>(
    progress?.visitedPerspectives ?? []
  );

  // 1. Weak topics take top priority
  for (const weak of weakTopics.slice(0, 2)) {
    recs.push({
      id: `rec-weak-${weak.topicId}`,
      title: `Practice questions on ${weak.topicName}`,
      reason: `Missed ${weak.incorrect} of ${weak.attempts} attempts in this session.`,
      actionType: 'practice_topic',
      actionLabel: 'Practice topic',
      topicId: weak.topicId,
      priority: 1,
    });

    const perspective = categoryToPerspective(weak.category);
    if (perspective === 'engineering' || perspective === 'medical') {
      recs.push({
        id: `rec-persp-${weak.topicId}`,
        title: `Revisit the ${perspective === 'engineering' ? 'engineering' : 'medical'} perspective`,
        reason: `Strengthen ${weak.topicName} using the approved ${perspective === 'engineering' ? 'Engineering' : 'Medical'} lens.`,
        actionType: 'open_perspective',
        actionLabel: 'Open perspective',
        perspective,
        priority: 2,
      });
    }
  }

  // 2. Retake missed questions
  const missedCount = progress?.missedQuestionIds.length ?? 0;
  if (missedCount > 0) {
    recs.push({
      id: `rec-missed-${session.id}`,
      title: 'Retake questions you previously missed',
      reason: `${missedCount} question${missedCount > 1 ? 's' : ''} ready for another try.`,
      actionType: 'retake_missed',
      actionLabel: 'Retake missed',
      priority: 2,
    });
  }

  // 3. Topics with 1 correct answer (not yet mastered)
  const almostMastered = summary.topicRows.find(
    (row) => row.status === 'practicing' && row.consecutiveCorrect === 1
  );
  if (almostMastered) {
    recs.push({
      id: `rec-confirm-${almostMastered.topic.id}`,
      title: `Confirm your understanding of ${almostMastered.topic.name}`,
      reason:
        'You answered one question correctly — one more correct answer in a row marks it mastered.',
      actionType: 'practice_topic',
      actionLabel: 'Practice again',
      topicId: almostMastered.topic.id,
      priority: 3,
    });
  }

  // 4. Unstarted topic foundation
  const unstarted = summary.topicRows.find((row) => row.status === 'not_started');
  if (unstarted) {
    recs.push({
      id: `rec-start-${unstarted.topic.id}`,
      title: `Review the foundation of ${unstarted.topic.name}`,
      reason: 'Not practiced yet in this session.',
      actionType: 'practice_topic',
      actionLabel: 'Start topic',
      topicId: unstarted.topic.id,
      priority: 4,
    });
  }

  // 5. Explore Engineering perspective if not visited yet
  if (!visitedPerspectives.has('engineering') && recs.length < 4) {
    recs.push({
      id: `rec-eng-${session.id}`,
      title: 'Revisit the engineering perspective',
      reason: 'Connect clinical decisions to device mechanics and material choices.',
      actionType: 'open_perspective',
      actionLabel: 'View lens',
      perspective: 'engineering',
      priority: 5,
    });
  }

  // 6. Unmastered flashcards
  const unmasteredCards = session.flashcards.filter(
    (c) => !masteredFlashcardIds.includes(c.id)
  );
  if (unmasteredCards.length > 0 && recs.length < 4) {
    recs.push({
      id: `rec-cards-${session.id}`,
      title: `Review ${unmasteredCards.length} remaining flashcard${unmasteredCards.length > 1 ? 's' : ''}`,
      reason: 'Active recall reinforces key definitions from the approved round.',
      actionType: 'open_flashcards',
      actionLabel: 'Open flashcards',
      priority: 6,
    });
  }

  return recs
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 4);
}

/**
 * Picks the best next adaptive question, prioritizing:
 * 1) explicitly selected topic filter
 * 2) missed-only queue
 * 3) weak topics (needs_revision)
 * 4) previously missed questions
 * 5) least-attempted topics / unattempted questions
 */
export function selectNextAdaptiveQuestion(
  questions: AdaptiveQuestion[],
  progress: SessionRevisionProgress | undefined,
  options?: {
    topicId?: string | null;
    missedOnly?: boolean;
    excludeQuestionId?: string | null;
  }
): AdaptiveQuestion | null {
  if (questions.length === 0) return null;

  let pool = questions;
  if (options?.topicId) {
    const filtered = questions.filter((q) => q.topicId === options.topicId);
    if (filtered.length > 0) pool = filtered;
  } else if (options?.missedOnly && progress && progress.missedQuestionIds.length > 0) {
    const missedSet = new Set(progress.missedQuestionIds);
    const filtered = questions.filter((q) => missedSet.has(q.id));
    if (filtered.length > 0) pool = filtered;
  }

  const nonExcluded =
    options?.excludeQuestionId && pool.length > 1
      ? pool.filter((q) => q.id !== options.excludeQuestionId)
      : pool;

  if (!progress) return nonExcluded[0] ?? null;

  const missedSet = new Set(progress.missedQuestionIds);
  const scored = nonExcluded.map((q, idx) => {
    const topic = progress.topics[q.topicId];
    const status = getTopicStatus(topic);
    let score = 0;
    if (missedSet.has(q.id)) score += 100;
    if (status === 'needs_revision') score += 70;
    else if (status === 'not_started') score += 45;
    else if (status === 'practicing') score += 25;
    else score += 5;

    // Slightly prefer questions not just answered
    const lastSeenIdx = progress.recentAttempts.findIndex(
      (a) => a.questionId === q.id
    );
    if (lastSeenIdx === -1) score += 15;
    else if (lastSeenIdx === 0) score -= 20;

    return { q, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored[0]?.q ?? null;
}

export function markPerspectiveVisited(
  current: SessionRevisionProgress | undefined,
  sessionId: string,
  perspective: PerspectiveMode
): SessionRevisionProgress {
  const base = current ?? createEmptySessionRevision(sessionId);
  if (base.visitedPerspectives.includes(perspective)) {
    return base;
  }
  return {
    ...base,
    visitedPerspectives: [...base.visitedPerspectives, perspective],
  };
}
