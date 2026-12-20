import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssistantPromptInput,
  buildGroundedSessionContext,
  extractApprovedSessionPayload,
  mapGeminiError,
  parseAssistantResponse,
  WARDLEARN_ASSISTANT_SYSTEM_INSTRUCTION,
} from './assistantPrompt';
import type { TeachingSession } from '../types';

function makeSession(overrides: Partial<TeachingSession> = {}): TeachingSession {
  return {
    id: 's-1',
    title: 'Volar Locking Plates',
    department: 'Orthopaedics',
    audience: 'Medical & Engineering',
    educatorName: 'Dr. Maya Patel',
    educatorRole: 'Consultant Educator',
    dateLabel: 'Today',
    durationSeconds: 600,
    status: 'shared',
    shareCode: 'WL-4082',
    learnersReached: 12,
    summary: 'Approved summary text.',
    transcript: [
      { id: 't1', speaker: 'Dr. Maya Patel', timestamp: '00:20', text: 'Check median nerve sensation first.' },
    ],
    teachingPoints: ['Balance stiffness and bone healing.'],
    terminology: [
      {
        id: 'term1',
        term: 'Stress Shielding',
        definition: 'Bone losing normal load stimulus due to an overly stiff implant.',
        context: 'Titanium vs stainless steel',
        lens: 'engineering',
      },
    ],
    questions: [
      {
        id: 'q1',
        question: 'Why titanium?',
        answer: 'Lower elastic modulus.',
        askedBy: 'Engineering Student',
      },
    ],
    removedSections: [],
    commonFoundation: {
      overview: 'Implant stability supports bone healing.',
      keyConcepts: ['Load sharing matters.'],
    },
    medicalPerspective: {
      title: 'Clinical Reasoning',
      focusLabel: 'Medical Lens',
      summary: 'Neurovascular checks first.',
      principles: ['Screen median nerve function.'],
      aiNote: 'Do not pass AI note as doctor-approved.',
    },
    engineeringPerspective: {
      title: 'Implant Mechanics',
      focusLabel: 'Engineering Lens',
      summary: 'Elastic modulus comparison.',
      principles: ['Ti-6Al-4V has lower stiffness than steel.'],
      aiNote: 'Do not pass AI note as doctor-approved.',
    },
    flashcards: [],
    quiz: [],
    ...overrides,
  };
}

test('system instruction contains required WardLearn safety and grounding rules', () => {
  assert.ok(WARDLEARN_ASSISTANT_SYSTEM_INSTRUCTION.includes("You are WardLearn's educational assistant."));
  assert.ok(WARDLEARN_ASSISTANT_SYSTEM_INSTRUCTION.includes('Additional AI Explanation'));
  assert.ok(WARDLEARN_ASSISTANT_SYSTEM_INSTRUCTION.includes('Do not pretend to be a doctor'));
});

test('extractApprovedSessionPayload omits removed sections and excludes unapproved aiNote text', () => {
  const session = makeSession({ removedSections: ['transcript', 'questions'] });
  const payload = extractApprovedSessionPayload(session);

  assert.equal(payload.transcript, undefined);
  assert.equal(payload.questions, undefined);
  assert.equal(payload.summary, 'Approved summary text.');
  assert.equal('aiNote' in (payload.medicalPerspective ?? {}), false);
  assert.equal('aiNote' in (payload.engineeringPerspective ?? {}), false);

  const ctx = buildGroundedSessionContext(payload);
  assert.ok(!ctx.includes('Check median nerve sensation first.'));
  assert.ok(ctx.includes('Stress Shielding'));
});

test('buildAssistantPromptInput adapts perspective and trims conversation history', () => {
  const payload = extractApprovedSessionPayload(makeSession());
  const history = Array.from({ length: 14 }, (_, i) => ({
    role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
    text: `Turn ${i + 1}`,
  }));

  const prompt = buildAssistantPromptInput(
    payload,
    'engineering',
    'Explain stress shielding simply.',
    history
  );

  assert.ok(prompt.includes('Engineering Perspective'));
  assert.ok(prompt.includes('Explain stress shielding simply.'));
  assert.ok(!prompt.includes('Turn 1\n'));
  assert.ok(prompt.includes('Turn 14'));
});

test('parseAssistantResponse handles valid JSON and fenced JSON cleanly', () => {
  const raw = '```json\n{"coveredInSession":true,"sessionGroundedAnswer":"Titanium lowers stress shielding.","additionalExplanation":null,"groundedSources":["Approved Terminology"]}\n```';
  const parsed = parseAssistantResponse(raw);

  assert.equal(parsed.coveredInSession, true);
  assert.equal(parsed.sessionGroundedAnswer, 'Titanium lowers stress shielding.');
  assert.equal(parsed.additionalExplanation, null);
  assert.deepEqual(parsed.groundedSources, ['Approved Terminology']);
});

test('parseAssistantResponse strips redundant Additional AI Explanation prefix', () => {
  const raw = JSON.stringify({
    coveredInSession: false,
    sessionGroundedAnswer: 'This topic was not covered in the approved session.',
    additionalExplanation: 'Additional AI Explanation: General educational note.',
    groundedSources: [],
  });
  const parsed = parseAssistantResponse(raw);
  assert.equal(parsed.coveredInSession, false);
  assert.equal(parsed.additionalExplanation, 'General educational note.');
});

test('parseAssistantResponse throws when grounded answer is missing', () => {
  assert.throws(() => parseAssistantResponse('{"coveredInSession":false,"sessionGroundedAnswer":""}'));
  assert.throws(() => parseAssistantResponse(''));
});

test('mapGeminiError classifies rate limits, auth failures, and generic upstream errors', () => {
  const rl = mapGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED quota exceeded' });
  assert.equal(rl.status, 429);
  assert.equal(rl.code, 'RATE_LIMITED');

  const auth = mapGeminiError({ status: 403, message: 'PERMISSION_DENIED' });
  assert.equal(auth.status, 403);
  assert.equal(auth.code, 'API_KEY_ERROR');

  const generic = mapGeminiError(new Error('socket hang up'));
  assert.equal(generic.status, 502);
  assert.equal(generic.retryable, true);
});
