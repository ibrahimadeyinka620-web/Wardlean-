import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_SESSIONS } from '../data/demoData';
import {
  buildRecommendations,
  evaluateShortAnswer,
  generateAdaptiveQuestions,
  getSessionProgressSummary,
  getTopicStatus,
  getWeakTopics,
  recordQuestionAttempt,
  recordQuizSubmission,
  selectNextAdaptiveQuestion,
} from './revisionEngine';

const orthoSession = INITIAL_SESSIONS.find((s) => s.id === 'session-ortho-4082')!;
const cardioSession = INITIAL_SESSIONS.find((s) => s.id === 'session-cardio-6120')!;

describe('generateAdaptiveQuestions', () => {
  it('generates all four required question types from approved session content', () => {
    const questions = generateAdaptiveQuestions(orthoSession);
    const types = new Set(questions.map((q) => q.type));
    assert.ok(types.has('mcq'));
    assert.ok(types.has('short_answer'));
    assert.ok(types.has('understanding'));
    assert.ok(types.has('clinical_reasoning'));
    assert.ok(questions.every((q) => q.sessionId === orthoSession.id));
  });

  it('excludes questions from sections removed by the doctor during review', () => {
    const trimmed = {
      ...orthoSession,
      removedSections: ['terminology', 'teachingPoints', 'questions'] as typeof orthoSession.removedSections,
    };
    const questions = generateAdaptiveQuestions(trimmed);
    assert.equal(
      questions.some((q) => q.type === 'short_answer'),
      false
    );
    assert.equal(
      questions.some((q) => q.sourceSection === 'Key Teaching Points'),
      false
    );
    assert.equal(
      questions.some((q) => q.sourceSection === 'Questions Discussed'),
      false
    );
  });
});

describe('evaluateShortAnswer', () => {
  it('marks responses matching key concepts from approved definitions as correct', () => {
    const result = evaluateShortAnswer(
      'An overly rigid implant carries most of the load and reduces normal stimulus to bone',
      ['rigid', 'implant', 'load', 'bone', 'stimulus']
    );
    assert.equal(result.correct, true);
    assert.ok(result.matchedKeywords.length >= 2);
  });

  it('marks blank or unrelated answers as incorrect', () => {
    const result = evaluateShortAnswer('unrelated weather sentence', [
      'rigid',
      'implant',
      'bone',
    ]);
    assert.equal(result.correct, false);
    assert.equal(result.matchedKeywords.length, 0);
  });
});

describe('mastery rules and weak-topic detection', () => {
  it('never marks a topic mastered after a single correct answer', () => {
    const q = generateAdaptiveQuestions(orthoSession)[0];
    const progress = recordQuestionAttempt(
      undefined,
      orthoSession,
      q,
      true,
      q.referenceAnswer
    );
    assert.equal(getTopicStatus(progress.topics[q.topicId]), 'practicing');
    assert.equal(getSessionProgressSummary(orthoSession, progress).topicsMastered, 0);
  });

  it('requires two consecutive correct answers with strong accuracy for mastery', () => {
    const questions = generateAdaptiveQuestions(orthoSession);
    const q = questions[0];
    let progress = recordQuestionAttempt(undefined, orthoSession, q, true, q.referenceAnswer);
    progress = recordQuestionAttempt(progress, orthoSession, q, true, q.referenceAnswer);
    assert.equal(getTopicStatus(progress.topics[q.topicId]), 'mastered');
    assert.equal(getSessionProgressSummary(orthoSession, progress).topicsMastered, 1);
  });

  it('flags a topic as needs_revision after repeated incorrect answers', () => {
    const engQuestion = generateAdaptiveQuestions(orthoSession).find(
      (q) => q.category === 'Engineering'
    )!;
    let progress = recordQuestionAttempt(undefined, orthoSession, engQuestion, false, 'wrong');
    // One wrong answer is not yet repeated
    assert.equal(getWeakTopics(orthoSession, progress).length, 0);

    // Second wrong answer triggers weak-topic detection
    progress = recordQuestionAttempt(progress, orthoSession, engQuestion, false, 'wrong again');
    const weak = getWeakTopics(orthoSession, progress);
    assert.equal(weak.length, 1);
    assert.equal(weak[0].topicId, engQuestion.topicId);
    assert.match(weak[0].gapExplanation, /Missed 2 of 2 attempts/);
  });

  it('updates recommendations dynamically when weak topics and missed questions exist', () => {
    const initialRecs = buildRecommendations(orthoSession, undefined, []);
    assert.ok(initialRecs.some((r) => r.title.toLowerCase().includes('review the foundation')));

    const engQuestion = generateAdaptiveQuestions(orthoSession).find(
      (q) => q.category === 'Engineering'
    )!;
    let progress = recordQuestionAttempt(undefined, orthoSession, engQuestion, false, 'wrong');
    progress = recordQuestionAttempt(progress, orthoSession, engQuestion, false, 'wrong');

    const updatedRecs = buildRecommendations(orthoSession, progress, []);
    assert.ok(
      updatedRecs.some(
        (r) =>
          r.actionType === 'practice_topic' &&
          r.topicId === engQuestion.topicId &&
          r.title.startsWith('Practice questions on')
      )
    );
    assert.ok(
      updatedRecs.some((r) => r.actionType === 'retake_missed')
    );

    const nextQ = selectNextAdaptiveQuestion(
      generateAdaptiveQuestions(orthoSession),
      progress
    );
    assert.equal(nextQ?.id, engQuestion.id);
  });
});

describe('session isolation and quiz submission sync', () => {
  it('records quiz submissions into per-session progress without affecting other sessions', () => {
    const wrongAnswers: Record<string, number> = {
      'qz-ortho-1': 1,
      'qz-ortho-2': 1,
      'qz-ortho-3': 1,
    };
    const orthoProgress = recordQuizSubmission(undefined, orthoSession, wrongAnswers);
    const orthoSummary = getSessionProgressSummary(orthoSession, orthoProgress);
    const cardioSummary = getSessionProgressSummary(cardioSession, undefined);

    assert.equal(orthoSummary.quizAttempts, 1);
    assert.equal(orthoSummary.incorrectAnswers, 3);
    assert.equal(orthoSummary.correctAnswers, 0);
    assert.equal(cardioSummary.quizAttempts, 0);
    assert.equal(cardioSummary.totalAnswered, 0);
  });
});
