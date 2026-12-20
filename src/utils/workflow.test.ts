import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDraftSessionContent,
  calculateQuizScore,
  calculateRevisionStats,
  filterSessions,
  formatDurationLabel,
  formatTimer,
  generateSessionCode,
  getSimulatedAssistantReply,
  normalizeSessionCode,
  validateJoinCode,
} from './workflow';
import type { TeachingSession } from '../types';

function makeSession(overrides: Partial<TeachingSession> = {}): TeachingSession {
  return {
    id: 'test-1',
    title: 'Distal Radius Fracture Fixation',
    department: 'Orthopaedics',
    audience: 'Medical & Engineering',
    educatorName: 'Dr. Maya Patel',
    educatorRole: 'Consultant Educator',
    dateLabel: 'Today',
    durationSeconds: 300,
    status: 'shared',
    shareCode: 'WL-4082',
    learnersReached: 18,
    summary: 'Fictional orthopaedic session covering locking plate biomechanics.',
    transcript: [],
    teachingPoints: ['Match fixation stiffness to bone quality and healing goals.'],
    terminology: [
      {
        id: 't1',
        term: 'Stress Shielding',
        definition: 'Reduction in bone density caused by overly stiff implants taking too much load.',
        context: 'Titanium plate comparison',
        lens: 'engineering',
      },
    ],
    questions: [
      {
        id: 'q1',
        question: 'Why are titanium alloys often favored over stainless steel?',
        answer: 'Lower elastic modulus reduces stress shielding.',
        askedBy: 'Engineering Student',
      },
    ],
    removedSections: [],
    commonFoundation: {
      overview: 'Shared foundation overview',
      keyConcepts: ['Load transfer drives bone healing.'],
    },
    medicalPerspective: {
      title: 'Clinical Concepts',
      focusLabel: 'Medical Lens',
      summary: 'Medical summary',
      principles: ['Assess neurovascular status first.'],
      aiNote: 'Simulated AI note',
    },
    engineeringPerspective: {
      title: 'Implant Mechanics',
      focusLabel: 'Engineering Lens',
      summary: 'Engineering summary',
      principles: ['Elastic modulus mismatch contributes to stress shielding.'],
      aiNote: 'Simulated AI note',
    },
    flashcards: [
      { id: 'f1', front: 'Q1', back: 'A1', category: 'Clinical' },
      { id: 'f2', front: 'Q2', back: 'A2', category: 'Engineering' },
    ],
    quiz: [
      {
        id: 'qz1',
        question: 'Which property measures stiffness?',
        options: ['Elastic modulus', 'Density', 'Porosity'],
        correctIndex: 0,
        explanation: 'Elastic modulus defines stress/strain ratio.',
        category: 'Engineering',
      },
      {
        id: 'qz2',
        question: 'What guides surgical indication?',
        options: ['Functional goals & stability', 'Plate color', 'Hospital floor'],
        correctIndex: 0,
        explanation: 'Indication anchors to clinical stability.',
        category: 'Clinical',
      },
    ],
    ...overrides,
  };
}

test('formatTimer pads minutes and seconds cleanly', () => {
  assert.equal(formatTimer(0), '00:00');
  assert.equal(formatTimer(9), '00:09');
  assert.equal(formatTimer(125), '02:05');
  assert.equal(formatTimer(-5), '00:00');
});

test('formatDurationLabel handles short and multi-minute durations', () => {
  assert.equal(formatDurationLabel(40), '40 sec');
  assert.equal(formatDurationLabel(120), '2 min');
  assert.equal(formatDurationLabel(185), '3 min');
});

test('normalizeSessionCode trims whitespace and uppercases', () => {
  assert.equal(normalizeSessionCode('  wl-4082 '), 'WL-4082');
});

test('generateSessionCode avoids existing codes and matches format', () => {
  const code = generateSessionCode(['WL-1000'], () => 0);
  assert.match(code, /^WL-\d{4}$/);
  assert.notEqual(code, 'WL-1000');
});

test('validateJoinCode rejects empty, malformed, missing, and awaiting-review sessions', () => {
  const shared = makeSession({ shareCode: 'WL-4082', status: 'shared' });
  const draft = makeSession({ id: 'draft-1', shareCode: 'WL-9999', status: 'awaiting_review' });

  const emptyRes = validateJoinCode('  ', [shared]);
  assert.equal(emptyRes.ok, false);

  const badFormat = validateJoinCode('ABC123', [shared]);
  assert.equal(badFormat.ok, false);

  const missing = validateJoinCode('WL-7777', [shared]);
  assert.equal(missing.ok, false);

  const unapproved = validateJoinCode('WL-9999', [shared, draft]);
  assert.equal(unapproved.ok, false);

  const valid = validateJoinCode('wl-4082', [shared, draft]);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.session.id, shared.id);
  }
});

test('buildDraftSessionContent creates editable awaiting-review session with optional topic fallback', () => {
  const draft = buildDraftSessionContent({
    topic: '',
    department: 'Cardiology',
    audience: 'Medical & Engineering',
    durationSeconds: 180,
    markers: ['00:45'],
  });

  assert.equal(draft.status, 'awaiting_review');
  assert.ok(draft.title.length > 0);
  assert.equal(draft.department, 'Cardiology');
  assert.equal(draft.transcript.length >= 3, true);
  assert.equal(draft.terminology.length >= 2, true);
  assert.ok(draft.summary.includes('1 key teaching moment'));
});

test('calculateQuizScore computes accurate totals and percentages', () => {
  const session = makeSession();
  const partial = calculateQuizScore({ qz1: 0, qz2: 2 }, session.quiz);
  assert.deepEqual(partial, { correct: 1, total: 2, percent: 50 });

  const full = calculateQuizScore({ qz1: 0, qz2: 0 }, session.quiz);
  assert.deepEqual(full, { correct: 2, total: 2, percent: 100 });

  const empty = calculateQuizScore({}, []);
  assert.deepEqual(empty, { correct: 0, total: 0, percent: 0 });
});

test('calculateRevisionStats counts only shared session flashcards and averages quizzes', () => {
  const shared = makeSession();
  const draft = makeSession({
    id: 'draft-2',
    status: 'awaiting_review',
    flashcards: [{ id: 'f-draft', front: 'D', back: 'D', category: 'Clinical' }],
  });

  const stats = calculateRevisionStats(
    [shared, draft],
    ['f1', 'f-draft'],
    { [shared.id]: { correct: 2, total: 2 } }
  );

  assert.equal(stats.totalFlashcards, 2);
  assert.equal(stats.masteredFlashcards, 1);
  assert.equal(stats.masteryPercent, 50);
  assert.equal(stats.quizzesCompleted, 1);
  assert.equal(stats.averageQuizPercent, 100);
});

test('filterSessions filters by status, department, and search query', () => {
  const s1 = makeSession({ id: '1', department: 'Orthopaedics', status: 'shared', title: 'Locking Plates' });
  const s2 = makeSession({ id: '2', department: 'Cardiology', status: 'awaiting_review', title: 'Aortic Valves', shareCode: 'WL-6120' });

  assert.equal(filterSessions([s1, s2], { status: 'shared' }).length, 1);
  assert.equal(filterSessions([s1, s2], { department: 'Cardiology' }).length, 1);
  assert.equal(filterSessions([s1, s2], { query: 'wl-6120' }).length, 1);
  assert.equal(filterSessions([s1, s2], { query: 'nonexistent' }).length, 0);
});

test('getSimulatedAssistantReply grounds answers in approved session material', () => {
  const session = makeSession();
  const eng = getSimulatedAssistantReply('Explain this from an engineering perspective.', session);
  assert.ok(eng.text.includes('Implant Mechanics'));
  assert.ok(eng.sourceLabel.toLowerCase().includes('simulated'));

  const terms = getSimulatedAssistantReply('Help me understand this terminology.', session);
  assert.ok(terms.text.includes('Stress Shielding'));
});
