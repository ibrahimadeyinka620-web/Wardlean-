import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildMaterialsPromptInput,
  buildTranscribedDraftSession,
  cleanTranscriptionOutput,
  isModelUnavailableError,
  normalizeAudioMimeType,
  parseGeneratedMaterials,
  validateAudioPayload,
} from './transcription';

describe('audio validation and MIME normalization', () => {
  it('strips codec parameters and normalizes supported audio MIME types', () => {
    assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
    assert.equal(normalizeAudioMimeType('audio/x-wav'), 'audio/wav');
    assert.equal(normalizeAudioMimeType('audio/m4a'), 'audio/mp4');
    assert.equal(normalizeAudioMimeType('application/octet-stream', 'round.mp3'), 'audio/mp3');
    assert.equal(normalizeAudioMimeType('image/png', 'photo.png'), null);
  });

  it('rejects empty, oversized, and unsupported audio payloads', () => {
    const empty = validateAudioPayload({ sizeBytes: 0, mimeType: 'audio/webm' });
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.code, 'EMPTY_AUDIO');

    const tooLarge = validateAudioPayload({
      sizeBytes: 25 * 1024 * 1024,
      mimeType: 'audio/wav',
    });
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.code, 'AUDIO_TOO_LARGE');

    const unsupported = validateAudioPayload({
      sizeBytes: 4096,
      mimeType: 'text/plain',
      fileName: 'notes.txt',
    });
    assert.equal(unsupported.ok, false);
    if (!unsupported.ok) assert.equal(unsupported.code, 'UNSUPPORTED_AUDIO');

    const valid = validateAudioPayload({
      sizeBytes: 4096,
      mimeType: 'audio/webm;codecs=opus',
    });
    assert.deepEqual(valid, { ok: true, mimeType: 'audio/webm' });
  });
});

describe('transcription cleaning and fallback detection', () => {
  it('detects empty or no-speech transcriptions cleanly', () => {
    assert.equal(cleanTranscriptionOutput('').noSpeechDetected, true);
    assert.equal(cleanTranscriptionOutput('[NO_SPEECH_DETECTED]').noSpeechDetected, true);

    const speech = cleanTranscriptionOutput(
      'Today we discuss [inaudible] pulse oximetry absorption ratios.'
    );
    assert.equal(speech.noSpeechDetected, false);
    assert.equal(speech.hasInaudible, true);
  });

  it('identifies 404/model-unavailable errors for fallback routing', () => {
    assert.equal(isModelUnavailableError({ status: 404, message: 'NOT_FOUND' }), true);
    assert.equal(isModelUnavailableError(new Error('API_KEY_INVALID')), false);
  });
});

describe('materials parsing and draft session construction', () => {
  it('parses fenced JSON materials and preserves transcript grounding and uncertainty notes', () => {
    const raw = `\`\`\`json
    {
      "title": "Pulse Oximetry & Beer-Lambert Absorption",
      "summary": "The educator explained how pulse oximeters compare red and infrared light absorption to estimate oxygen saturation.",
      "transcriptLines": [
        { "speaker": "Dr. Maya Patel", "timestamp": "00:05", "text": "Pulse oximeters measure red at 660 nm and infrared at 940 nm." }
      ],
      "teachingPoints": [
        "Oxyhemoglobin and deoxyhemoglobin absorb red and infrared light differently."
      ],
      "terminology": [
        {
          "term": "Beer-Lambert Law",
          "definition": "Relates optical attenuation to path length and absorber concentration.",
          "context": "Used to interpret photodiode signals across the fingertip.",
          "lens": "engineering"
        }
      ],
      "questions": [],
      "commonFoundation": {
        "overview": "Optical sensing converts pulsatile arterial absorption into saturation estimates.",
        "keyConcepts": ["Pulsatile AC signal isolates arterial blood."]
      },
      "medicalPerspective": {
        "title": "Clinical Monitoring",
        "summary": "SpO2 trends require checking perfusion and waveform quality.",
        "principles": ["Low perfusion or motion artifact degrades reading reliability."],
        "aiNote": "Educational note."
      },
      "engineeringPerspective": {
        "title": "Photoplethysmography Sensing",
        "summary": "Dual-wavelength LEDs and photodiode ratio-of-ratios cancel static tissue.",
        "principles": ["AC/DC normalization separates arterial pulse from bone and venous blood."],
        "aiNote": "Educational note."
      },
      "flashcards": [
        {
          "front": "Which two wavelengths are standard in pulse oximetry?",
          "back": "660 nm (red) and 940 nm (infrared).",
          "category": "Engineering"
        }
      ],
      "quiz": [
        {
          "question": "Why does pulse oximetry isolate the pulsatile AC component?",
          "options": ["To focus on arterial blood changes", "To heat the tissue", "To increase venous pressure"],
          "correctIndex": 0,
          "explanation": "The pulsatile component corresponds to arterial inflow.",
          "category": "Engineering"
        }
      ],
      "uncertainNotes": ["One phrase around motion artifact threshold was [inaudible]."]
    }
    \`\`\``;

    const promptInput = buildMaterialsPromptInput({
      transcriptText: 'Pulse oximeters measure red at 660 nm and infrared at 940 nm.',
      topic: '',
      department: 'Biomedical Devices',
      audience: 'Medical & Engineering',
      durationSeconds: 32,
      markers: ['00:12'],
    });
    assert.ok(promptInput.includes('00:12'));
    assert.ok(promptInput.includes('660 nm'));

    const parsed = parseGeneratedMaterials(raw, {
      topic: '',
      department: 'Biomedical Devices',
      transcriptText: 'fallback',
    });
    const draft = buildTranscribedDraftSession({
      materials: parsed,
      department: 'Biomedical Devices',
      audience: 'Medical & Engineering',
      durationSeconds: 32,
      sourceType: 'microphone',
      transcriptionModel: 'gemini-3.5-transcribe',
    });

    assert.equal(draft.status, 'awaiting_review');
    assert.equal(draft.audioSourceType, 'microphone');
    assert.equal(draft.transcriptionModel, 'gemini-3.5-transcribe');
    assert.equal(draft.uncertainNotes?.length, 1);
    assert.equal(draft.questions.length, 0);
    assert.equal(draft.terminology[0].lens, 'engineering');
    assert.equal(draft.quiz[0].correctIndex, 0);
  });
});
