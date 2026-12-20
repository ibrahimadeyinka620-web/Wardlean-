import type {
  AudienceType,
  QuizQuestion,
  SessionStatus,
  TeachingSession,
} from '../types';

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationLabel(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) {
    return `${safe} sec`;
  }
  const mins = Math.round(safe / 60);
  return `${mins} min`;
}

export function normalizeSessionCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function generateSessionCode(
  existingCodes: string[],
  randomFn: () => number = Math.random
): string {
  const normalizedExisting = new Set(existingCodes.map(normalizeSessionCode));
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const digits = Math.floor(1000 + randomFn() * 9000);
    const candidate = `WL-${digits}`;
    if (!normalizedExisting.has(candidate)) {
      return candidate;
    }
  }
  return `WL-${Date.now().toString().slice(-4)}`;
}

export function validateJoinCode(
  rawCode: string,
  sessions: TeachingSession[]
): { ok: true; session: TeachingSession } | { ok: false; error: string } {
  const code = normalizeSessionCode(rawCode);

  if (!code) {
    return { ok: false, error: 'Enter a session code to continue.' };
  }

  if (!/^WL-\d{4}$/.test(code)) {
    return {
      ok: false,
      error: 'Demo session codes follow the format WL-1234 (e.g., WL-4082).',
    };
  }

  const matched = sessions.find(
    (s) => s.shareCode && normalizeSessionCode(s.shareCode) === code
  );

  if (!matched) {
    return {
      ok: false,
      error: `No demo session matches "${code}". Check the code or choose one of the listed sample codes.`,
    };
  }

  if (matched.status !== 'shared') {
    return {
      ok: false,
      error: 'This session is still awaiting doctor review and has not been shared yet.',
    };
  }

  return { ok: true, session: matched };
}

export function calculateQuizScore(
  answers: Record<string, number>,
  questions: QuizQuestion[]
): { correct: number; total: number; percent: number } {
  const total = questions.length;
  if (total === 0) {
    return { correct: 0, total: 0, percent: 0 };
  }
  let correct = 0;
  for (const q of questions) {
    if (answers[q.id] === q.correctIndex) {
      correct += 1;
    }
  }
  return {
    correct,
    total,
    percent: Math.round((correct / total) * 100),
  };
}

export function calculateRevisionStats(
  sessions: TeachingSession[],
  masteredIds: string[],
  quizScores: Record<string, { correct: number; total: number }>
): {
  totalFlashcards: number;
  masteredFlashcards: number;
  masteryPercent: number;
  quizzesCompleted: number;
  totalSharedSessions: number;
  averageQuizPercent: number;
} {
  const shared = sessions.filter((s) => s.status === 'shared');
  const allCardIds = new Set<string>();
  for (const s of shared) {
    for (const c of s.flashcards) {
      allCardIds.add(c.id);
    }
  }
  const masteredSet = new Set(masteredIds);
  let masteredCount = 0;
  for (const id of allCardIds) {
    if (masteredSet.has(id)) {
      masteredCount += 1;
    }
  }

  const scoredEntries = Object.values(quizScores).filter((r) => r.total > 0);
  const quizzesCompleted = scoredEntries.length;
  const averageQuizPercent =
    quizzesCompleted > 0
      ? Math.round(
          scoredEntries.reduce(
            (sum, entry) => sum + (entry.correct / entry.total) * 100,
            0
          ) / quizzesCompleted
        )
      : 0;

  return {
    totalFlashcards: allCardIds.size,
    masteredFlashcards: masteredCount,
    masteryPercent:
      allCardIds.size > 0
        ? Math.round((masteredCount / allCardIds.size) * 100)
        : 0,
    quizzesCompleted,
    totalSharedSessions: shared.length,
    averageQuizPercent,
  };
}

export function filterSessions(
  sessions: TeachingSession[],
  options: { query?: string; status?: SessionStatus | 'all'; department?: string }
): TeachingSession[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const status = options.status ?? 'all';
  const dept = options.department ?? 'All';

  return sessions.filter((session) => {
    if (status !== 'all' && session.status !== status) {
      return false;
    }
    if (dept !== 'All' && session.department !== dept) {
      return false;
    }
    if (!q) {
      return true;
    }
    return (
      session.title.toLowerCase().includes(q) ||
      session.department.toLowerCase().includes(q) ||
      session.summary.toLowerCase().includes(q) ||
      (session.shareCode ?? '').toLowerCase().includes(q)
    );
  });
}

const DEFAULT_TOPICS_BY_DEPT: Record<string, string> = {
  Orthopaedics: 'Intramedullary Nailing & Fracture Healing Mechanics',
  Cardiology: 'Pacemaker Lead Sensing & Biocompatible Materials',
  'Respiratory Care': 'High-Flow Nasal Oxygen & Airway Flow Dynamics',
  'General Surgery': 'Laparoscopic Trocar Design & Tissue Closure',
  'Biomedical Devices': 'Closed-Loop Glucose Monitoring & Sensor Drift',
};

export function buildDraftSessionContent(input: {
  topic?: string;
  department: string;
  audience: AudienceType;
  durationSeconds: number;
  markers?: string[];
}): TeachingSession {
  const cleanTopic = input.topic?.trim();
  const title =
    cleanTopic && cleanTopic.length > 0
      ? cleanTopic
      : DEFAULT_TOPICS_BY_DEPT[input.department] ??
        `${input.department} Teaching Round`;
  const durationSeconds = Math.max(45, input.durationSeconds);
  const id = `session-draft-${Date.now()}`;
  const markerNote =
    input.markers && input.markers.length > 0
      ? ` The educator flagged ${input.markers.length} key teaching moment${input.markers.length > 1 ? 's' : ''} during the discussion.`
      : '';

  return {
    id,
    title,
    department: input.department,
    audience: input.audience,
    educatorName: 'Dr. Maya Patel',
    educatorRole: 'Consultant Educator',
    dateLabel: 'Today · Demo Draft',
    durationSeconds,
    status: 'awaiting_review',
    learnersReached: 0,
    summary: `Fictional teaching discussion focused on "${title}" within ${input.department}. The session connects foundational anatomical and physiological principles to practical bedside reasoning and the physical design considerations of devices discussed during the round.${markerNote}`,
    transcript: [
      {
        id: `${id}-t1`,
        speaker: 'Dr. Maya Patel',
        timestamp: '00:18',
        text: `Welcome everyone. In today's teaching session on ${title}, let's start from the core clinical principle before examining how the supporting technology behaves under real conditions.`,
      },
      {
        id: `${id}-t2`,
        speaker: 'Medical Student',
        timestamp: '01:04',
        text: 'When deciding between conservative management and procedural intervention, which signs carry the most weight at the bedside?',
      },
      {
        id: `${id}-t3`,
        speaker: 'Dr. Maya Patel',
        timestamp: '01:42',
        text: 'Always anchor on stability, functional goals, and tissue healing capacity first. Guidelines frame the options, while bedside assessment tells us what is appropriate for a given context.',
      },
      {
        id: `${id}-t4`,
        speaker: 'Engineering Student',
        timestamp: '02:29',
        text: 'From a design angle, how do material choice and geometry change long-term reliability once the device is in active clinical use?',
      },
      {
        id: `${id}-t5`,
        speaker: 'Dr. Maya Patel',
        timestamp: '03:11',
        text: 'Great cross-discipline question. Stiffness mismatch, surface fatigue, and sterilization cycles all influence how reliably a tool performs alongside living tissue.',
      },
    ],
    teachingPoints: [
      `Start every ${input.department.toLowerCase()} discussion by distinguishing core physiology from secondary technical details.`,
      'Pair bedside reasoning with clear criteria for escalation versus conservative monitoring.',
      'Highlight how material selection, tolerance limits, and human factors affect clinical usability.',
      'Document unfamiliar terminology immediately so medical and engineering students build a shared vocabulary.',
    ],
    terminology: [
      {
        id: `${id}-term1`,
        term: 'Biocompatibility',
        definition:
          'The ability of a material or device to perform its intended function without triggering an undesirable local or systemic tissue response.',
        context: 'Referenced when reviewing device-tissue interaction during teaching.',
        lens: 'common',
      },
      {
        id: `${id}-term2`,
        term: 'Clinical Indication',
        definition:
          'A valid medical reason to recommend a specific diagnostic test, medication, or interventional procedure.',
        context: 'Used to frame decision-making before choosing an intervention.',
        lens: 'medical',
      },
      {
        id: `${id}-term3`,
        term: 'Fatigue Resistance',
        definition:
          'A material’s capacity to endure repeated cyclic loading over time without initiating structural cracks or failure.',
        context: 'Explained in relation to repeated mechanical stress during everyday function.',
        lens: 'engineering',
      },
    ],
    questions: [
      {
        id: `${id}-q1`,
        question: 'Why should students map clinical goals before discussing device specs?',
        answer:
          'Because device performance is only meaningful when aligned to tissue biology, patient safety margins, and practical bedside workflows.',
        askedBy: 'Educator Prompt',
      },
      {
        id: `${id}-q2`,
        question: 'Where do medical and engineering vocabularies commonly overlap in this topic?',
        answer:
          'Concepts such as pressure, compliance, stability, and biological response describe the same physical reality from complementary angles.',
        askedBy: 'Engineering Student',
      },
    ],
    removedSections: [],
    commonFoundation: {
      overview: `Both medical and engineering learners benefit from grounding ${title} in shared physical and biological constraints: stability, tissue response, safety margins, and clear communication during clinical teaching.`,
      keyConcepts: [
        'Tissue response interacts directly with physical forces and device geometry.',
        'Shared terminology reduces miscommunication between clinical and technical teams.',
        'Observing real teaching discussions turns abstract formulas and textbook criteria into memorable context.',
      ],
    },
    medicalPerspective: {
      title: 'Clinical Concepts & Reasoning',
      focusLabel: 'Medical Lens',
      summary: `Doctor-reviewed focus areas for medical learners reviewing "${title}".`,
      principles: [
        'Recognize the key clinical indications and contraindications discussed in the round.',
        'Structure assessment around anatomy, functional impact, and safe follow-up priorities.',
        'Translate technical device parameters into plain explanations for patients and colleagues.',
      ],
      aiNote:
        'AI-generated study note (Simulated): Consider reviewing textbook anatomy pathways and comparing conservative versus interventional criteria after reading the doctor-approved summary.',
    },
    engineeringPerspective: {
      title: 'Materials, Mechanics & Device Principles',
      focusLabel: 'Engineering Lens',
      summary: `Biomedical engineering principles related to the concepts discussed in "${title}".`,
      principles: [
        'Evaluate how cyclic load, stiffness, or fluid resistance shapes component design choices.',
        'Consider biocompatibility, surface finish, and sterilization resilience as core constraints.',
        'Account for bedside ergonomics and failure-mode visibility during clinical use.',
      ],
      aiNote:
        'AI-generated study note (Simulated): Try sketching a free-body diagram or signal-flow diagram for the device mentioned in this teaching session to connect theory with clinical use.',
    },
    flashcards: [
      {
        id: `${id}-fc1`,
        front: `What is the central teaching principle highlighted in "${title}"?`,
        back: 'Align physiological and clinical stability goals with appropriate device behavior and material constraints.',
        category: 'Foundational',
      },
      {
        id: `${id}-fc2`,
        front: 'Define biocompatibility in a clinical device context.',
        back: 'The ability of a material to fulfill its intended function without causing an adverse local or systemic tissue reaction.',
        category: 'Engineering',
      },
      {
        id: `${id}-fc3`,
        front: 'Why is a clinical indication established before selecting an intervention?',
        back: 'It anchors the decision to evidence, expected benefit, and safety rather than habit or technology availability.',
        category: 'Clinical',
      },
    ],
    quiz: [
      {
        id: `${id}-qz1`,
        question: 'In WardLearn’s teaching model, why is doctor review required before sharing?',
        options: [
          'To ensure clinical accuracy and keep the educator responsible for approved teaching content.',
          'To replace all textbooks automatically.',
          'To anonymize real-time patient lab feeds.',
        ],
        correctIndex: 0,
        explanation:
          'WardLearn keeps the clinician accountable for reviewing, editing, and approving organized teaching material prior to student release.',
        category: 'Foundational',
      },
      {
        id: `${id}-qz2`,
        question: 'Which engineering property measures resistance to repeated cyclic loading?',
        options: ['Fatigue resistance', 'Thermal conductivity', 'Electrical impedance'],
        correctIndex: 0,
        explanation:
          'Fatigue resistance describes how well a material withstands repeated stress cycles over time without structural failure.',
        category: 'Engineering',
      },
    ],
  };
}

export function getSimulatedAssistantReply(
  prompt: string,
  session: TeachingSession
): { text: string; sourceLabel: string } {
  const lower = prompt.toLowerCase();
  const topTerms = session.terminology
    .slice(0, 2)
    .map((t) => `${t.term} (${t.definition})`)
    .join('; ');
  const firstPoint =
    session.teachingPoints[0] ?? session.commonFoundation.keyConcepts[0] ?? '';

  if (lower.includes('simple')) {
    return {
      text: `In simple terms, "${session.title}" is about connecting what happens biologically with how clinicians decide what to do next. The core takeaway approved by ${session.educatorName} is: ${firstPoint}\n\nThink of it in two layers: first understand the normal structure and goal, then look at how the clinical or engineering choice restores function safely.`,
      sourceLabel: `Grounded in approved session summary & key points · Simulated demo reply`,
    };
  }

  if (lower.includes('terminology') || lower.includes('term') || lower.includes('define')) {
    const termsBlock = session.terminology
      .map((t) => `• ${t.term}: ${t.definition}`)
      .join('\n');
    return {
      text: `Here are the key terms from this doctor-approved session:\n\n${termsBlock || topTerms}\n\nEach definition above is drawn directly from the approved Terminology tab for quick revision.`,
      sourceLabel: `Grounded in approved Terminology section · Simulated demo reply`,
    };
  }

  if (lower.includes('engineering') || lower.includes('material') || lower.includes('device') || lower.includes('biomechan')) {
    const engPoints = session.engineeringPerspective.principles
      .map((p) => `• ${p}`)
      .join('\n');
    return {
      text: `From an engineering perspective, this session connects directly to ${session.engineeringPerspective.title}:\n\n${engPoints}\n\nNotice how the approved clinical discussion frames real constraints (tissue limits, cyclic loading, or bedside usability) that engineering designs have to respect.`,
      sourceLabel: `Grounded in approved session + Engineering Perspective · Simulated demo reply`,
    };
  }

  if (lower.includes('study') || lower.includes('further') || lower.includes('next') || lower.includes('revision')) {
    const qSample = session.questions[0]?.question;
    return {
      text: `Based on "${session.title}", here is a focused study path:\n\n1. Re-read the doctor-approved Key Concepts and compare the Medical and Engineering lenses side by side.\n2. Review the ${session.terminology.length} key terms and test yourself with the ${session.flashcards.length} session flashcards in Revision.\n3. Take the ${session.quiz.length}-question practice quiz.${qSample ? `\n4. Reflect on the discussion question: "${qSample}"` : ''}`,
      sourceLabel: `Grounded in approved session & Revision deck · Simulated demo reply`,
    };
  }

  return {
    text: `Based on the doctor-approved material for "${session.title}": ${session.summary}\n\nKey takeaway to anchor on: ${firstPoint}\n\nNote: This is a simulated demo reply designed to show how WardLearn keeps explanations tied strictly to the approved teaching session.`,
    sourceLabel: `Grounded in approved session content · Simulated demo reply`,
  };
}
