import type {
  CohortStudent,
  DemoStudentProfile,
  StudentProgressState,
  TeachingSession,
  WardLearnState,
} from '../types';

export const DOCTOR_AVATAR_URL =
  '/src/assets/images/doctor_patel_real.jpg';
export const STUDENT_AVATAR_URL =
  '/src/assets/images/student_alex_real.jpg';
export const ORTHO_DIAGRAM_URL =
  '/src/assets/images/ortho_distal_radius_xray.jpg';
export const CARDIAC_DIAGRAM_URL =
  '/src/assets/images/cardiac_echo_real.jpg';
export const WARD_ROUND_HERO_URL =
  '/src/assets/images/ward_round_real.jpg';

export const DEPARTMENTS = [
  'Orthopaedics',
  'Cardiology',
  'Respiratory Care',
  'General Surgery',
  'Biomedical Devices',
];

export const INITIAL_SESSIONS: TeachingSession[] = [
  {
    id: 'session-ortho-4082',
    title: 'Distal Radius Fracture Fixation & Volar Locking Plates',
    department: 'Orthopaedics',
    audience: 'Medical & Engineering',
    educatorName: 'Dr. Maya Patel',
    educatorRole: 'Consultant Orthopaedic Educator',
    dateLabel: 'Dec 17 · Fictional Demo',
    durationSeconds: 740,
    status: 'shared',
    shareCode: 'WL-4082',
    learnersReached: 24,
    imageUrl: ORTHO_DIAGRAM_URL,
    imageAlt: 'Radiograph of a distal radius fracture stabilized with fixation pins',
    summary:
      'A fictional ward teaching session comparing conservative casting with volar locking plate fixation for unstable distal radius fractures. The discussion links fracture geometry and neurovascular safety with implant stiffness, load transfer, and titanium alloy selection.',
    transcript: [
      {
        id: 'o-t1',
        speaker: 'Dr. Maya Patel',
        timestamp: '00:24',
        text: 'Before choosing any implant, look at the fracture pattern, joint congruence, and whether the patient has soft-tissue compromise or median nerve symptoms.',
      },
      {
        id: 'o-t2',
        speaker: 'Medical Student',
        timestamp: '01:36',
        text: 'How does volar locking fixation differ clinically from traditional dorsal plating for osteoporotic bone?',
      },
      {
        id: 'o-t3',
        speaker: 'Dr. Maya Patel',
        timestamp: '02:18',
        text: 'Volar placement generally reduces extensor tendon irritation, while fixed-angle locking screws create a stable scaffold even when cortical bone quality is reduced.',
      },
      {
        id: 'o-t4',
        speaker: 'Engineering Student',
        timestamp: '04:05',
        text: 'Why do most locking plates use Ti-6Al-4V titanium alloy rather than stiffer 316L stainless steel?',
      },
      {
        id: 'o-t5',
        speaker: 'Dr. Maya Patel',
        timestamp: '04:52',
        text: 'Titanium has a lower elastic modulus—closer to cortical bone—which helps reduce stress shielding and supports favorable biological healing while preserving strong fatigue resistance.',
      },
    ],
    teachingPoints: [
      'Screen neurovascular status (especially median nerve distribution) and skin integrity before planning reduction or fixation.',
      'Fixed-angle locking screws act as an internal fixator, improving angular stability in lower-density bone.',
      'Balancing implant stiffness with natural bone loading reduces the risk of stress shielding around healing tissue.',
      'Early safe range-of-motion goals influence both surgical approach and implant contouring.',
    ],
    terminology: [
      {
        id: 'o-term1',
        term: 'Volar Locking Plate',
        definition:
          'An internal fixation plate positioned on the palmar side of the distal radius whose threaded screw heads lock rigidly into the plate holes.',
        context: 'Primary device discussed for stabilizing intra-articular distal radius fractures.',
        lens: 'common',
      },
      {
        id: 'o-term2',
        term: 'Intra-articular Congruence',
        definition:
          'Smooth, anatomically aligned continuity of the cartilage surface inside a joint after fracture reduction.',
        context: 'Highlighted as a clinical goal to lower long-term post-traumatic arthritis risk.',
        lens: 'medical',
      },
      {
        id: 'o-term3',
        term: 'Stress Shielding',
        definition:
          'A mechanical effect where an overly rigid implant carries a disproportionate share of load, reducing normal mechanical stimulus to adjacent bone.',
        context: 'Used to explain why material stiffness matters when choosing titanium over steel.',
        lens: 'engineering',
      },
      {
        id: 'o-term4',
        term: 'Elastic Modulus (Young’s Modulus)',
        definition:
          'A material property measuring stiffness—the ratio of mechanical stress to elastic strain under load.',
        context: 'Compared between cortical bone, titanium alloy, and stainless steel.',
        lens: 'engineering',
      },
    ],
    questions: [
      {
        id: 'o-q1',
        question: 'Why does a fixed-angle locking screw resist pull-out better than a standard non-locking screw in soft bone?',
        answer:
          'Because the screw threads lock directly into the plate, loads are distributed across the whole construct instead of relying solely on friction between the plate and fragile bone.',
        askedBy: 'Medical Student',
      },
      {
        id: 'o-q2',
        question: 'If lower stiffness helps reduce stress shielding, why can’t plates be made from a very flexible polymer?',
        answer:
          'Excessive micromotion across an unstable fracture can disrupt bridging callus formation and risk fatigue failure before union is achieved.',
        askedBy: 'Engineering Student',
      },
    ],
    removedSections: [],
    commonFoundation: {
      overview:
        'A fracture implant has to solve two problems at once: hold bone fragments securely enough for safe biological healing, while avoiding excessive rigidity or soft-tissue irritation.',
      keyConcepts: [
        'Joint stability and smooth articular alignment protect long-term wrist function.',
        'Locking plates transfer loads through rigid screw-plate junctions rather than bone-plate friction.',
        'Material selection balances stiffness, strength, fatigue life, and biocompatibility.',
      ],
    },
    medicalPerspective: {
      title: 'Clinical Reasoning & Fracture Assessment',
      focusLabel: 'Medical Lens',
      summary:
        'Core bedside assessment steps and surgical rationale reviewed by Dr. Patel.',
      principles: [
        'Always document distal radial pulse, capillary refill, and median nerve sensation before manipulation.',
        'Distinguish stable extra-articular patterns suitable for immobilization from unstable or displaced intra-articular patterns.',
        'Position plates thoughtfully to protect flexor tendons on the volar surface and avoid prominent hardware.',
      ],
      aiNote:
        'Additional AI explanation (Simulated): Notice how this session links radiographic alignment goals directly with functional recovery—compare how locking vs. compression screws behave when osteoporotic bone reduces screw purchase.',
    },
    engineeringPerspective: {
      title: 'Implant Biomechanics & Biomaterials',
      focusLabel: 'Engineering Lens',
      summary:
        'Load-path mechanics and alloy trade-offs underlying volar locking plate systems.',
      principles: [
        'Fixed-angle screw-plate interfaces convert bending forces into shear/compression across the locked construct.',
        'Ti-6Al-4V (~110 GPa modulus) sits closer to cortical bone (~15–20 GPa) than 316L stainless steel (~200 GPa), lowering stress shielding.',
        'Low-profile chamfered plate edges and recessed screw heads reduce adjacent tendon abrasion.',
      ],
      aiNote:
        'Additional AI explanation (Simulated): In biomechanics coursework, this construct is modeled as a composite beam under cyclic cantilever loading during wrist flexion and grip.',
    },
    flashcards: [
      {
        id: 'fc-ortho-1',
        front: 'What is the primary mechanical difference between a locking plate and a conventional compression plate?',
        back: 'Threaded screw heads lock into the plate itself to create a fixed-angle internal fixator, instead of relying on friction between plate and bone.',
        category: 'Foundational',
      },
      {
        id: 'fc-ortho-2',
        front: 'Which nerve should be assessed closely in distal radius fractures?',
        back: 'The median nerve, which passes through the carpal tunnel immediately volar to the distal radius.',
        category: 'Clinical',
      },
      {
        id: 'fc-ortho-3',
        front: 'Why does titanium alloy help reduce stress shielding compared with stainless steel?',
        back: 'Titanium has a lower elastic modulus (~110 GPa vs. ~200 GPa), allowing more physiological load sharing with healing bone.',
        category: 'Engineering',
      },
    ],
    quiz: [
      {
        id: 'qz-ortho-1',
        question: 'Why is articular congruence emphasized when reviewing wrist fracture alignment?',
        options: [
          'Smooth joint surfaces reduce abnormal wear and long-term joint stiffness.',
          'It allows plates to be placed without screws.',
          'It eliminates the need for neurovascular checks.',
        ],
        correctIndex: 0,
        explanation:
          'Restoring smooth joint congruence helps maintain normal cartilage loading and reduces post-traumatic arthritis risk.',
        category: 'Clinical',
      },
      {
        id: 'qz-ortho-2',
        question: 'What does stress shielding refer to in orthopaedic implant design?',
        options: [
          'An overly stiff implant carrying most load and depriving healing bone of normal stress stimulus.',
          'A coating that blocks magnetic resonance imaging signals.',
          'Friction heating generated while drilling bone.',
        ],
        correctIndex: 0,
        explanation:
          'Stress shielding happens when an implant carries disproportionate mechanical load relative to the adjacent bone.',
        category: 'Engineering',
      },
      {
        id: 'qz-ortho-3',
        question: 'Which feature allows locking plates to maintain stability in lower-density bone?',
        options: [
          'Fixed-angle threaded lock between screw head and plate hole.',
          'Bright metallic polishing on the outer shaft.',
          'Absorbable cotton sutures wrapped over the radius.',
        ],
        correctIndex: 0,
        explanation:
          'The fixed-angle thread lock creates a unified construct that distributes load across all screws.',
        category: 'Foundational',
      },
    ],
  },
  {
    id: 'session-cardio-6120',
    title: 'Aortic Stenosis & Transcatheter Valve Stent Mechanics',
    department: 'Cardiology',
    audience: 'Medical & Engineering',
    educatorName: 'Dr. Maya Patel',
    educatorRole: 'Consultant Educator',
    dateLabel: 'Dec 15 · Fictional Demo',
    durationSeconds: 615,
    status: 'shared',
    shareCode: 'WL-6120',
    learnersReached: 19,
    imageUrl: CARDIAC_DIAGRAM_URL,
    imageAlt: 'Clinical echocardiogram ultrasound screen with Doppler sector overlay',
    summary:
      'A fictional interdisciplinary seminar examining how severe aortic stenosis alters pressure gradients across the aortic valve and how collapsible stent frames enable minimally invasive transcatheter replacement.',
    transcript: [
      {
        id: 'c-t1',
        speaker: 'Dr. Maya Patel',
        timestamp: '00:32',
        text: 'As the aortic valve narrows, the left ventricle generates higher systolic pressure to push blood forward. Over time, concentric hypertrophy compensates—until symptoms emerge.',
      },
      {
        id: 'c-t2',
        speaker: 'Engineering Student',
        timestamp: '02:14',
        text: 'How can a replacement valve stent collapse tightly into a narrow catheter yet stay anchored inside a beating aortic root?',
      },
      {
        id: 'c-t3',
        speaker: 'Dr. Maya Patel',
        timestamp: '03:08',
        text: 'Self-expanding frames often rely on Nitinol—a shape-memory nickel-titanium alloy—while balloon-expandable frames use ductile cobalt-chromium alloys deployed under controlled radial force.',
      },
    ],
    teachingPoints: [
      'Aortic stenosis produces a rising pressure gradient and left ventricular pressure overload.',
      'Paravalvular leak occurs when the prosthetic frame does not seal completely against irregular calcified tissue.',
      'Nitinol’s superelasticity allows self-expanding stents to compress inside catheters and reopen at body temperature.',
    ],
    terminology: [
      {
        id: 'c-term1',
        term: 'Transvalvular Pressure Gradient',
        definition:
          'The pressure difference measured across a heart valve during blood flow, elevated in valve stenosis.',
        context: 'Used in echocardiography teaching to describe severity of obstruction.',
        lens: 'medical',
      },
      {
        id: 'c-term2',
        term: 'Nitinol (Shape-Memory Alloy)',
        definition:
          'A nickel-titanium alloy exhibiting superelasticity and temperature-driven shape recovery.',
        context: 'Enables collapsible self-expanding transcatheter valve frames.',
        lens: 'engineering',
      },
      {
        id: 'c-term3',
        term: 'Paravalvular Leak',
        definition:
          'Blood flowing backward around the outside rim of an implanted prosthetic valve rather than through its leaflets.',
        context: 'Common engineering sealing challenge around calcified anatomy.',
        lens: 'common',
      },
    ],
    questions: [
      {
        id: 'c-q1',
        question: 'Why must valve durability testing simulate hundreds of millions of cardiac cycles?',
        answer:
          'At roughly 70 beats per minute, a valve opens and closes over 35 million times each year—fatigue resistance is essential.',
        askedBy: 'Engineering Student',
      },
    ],
    removedSections: [],
    commonFoundation: {
      overview:
        'Transcatheter valve design requires harmonizing hemodynamic flow, anatomical sealing, and delivery through narrow blood vessels.',
      keyConcepts: [
        'Valve stenosis forces higher upstream ventricular pressure.',
        'Frame sizing balances radial anchoring force against risk of conduction-system compression.',
        'Sealing skirts mitigate leaks caused by uneven calcific deposits.',
      ],
    },
    medicalPerspective: {
      title: 'Hemodynamics & Clinical Presentation',
      focusLabel: 'Medical Lens',
      summary:
        'Classic physiological consequences of aortic outflow obstruction discussed in teaching.',
      principles: [
        'Recognize the educational triad associated with severe stenosis: exertional dyspnea, angina, and syncope.',
        'Correlate systolic ejection murmur characteristics with turbulent flow across a narrowed orifice.',
        'Appreciate why pre-procedural imaging sizes the annulus carefully before selecting a prosthesis.',
      ],
      aiNote:
        'Additional AI explanation (Simulated): Pair the Bernoulli relationship from physiology with echocardiographic velocity estimates to visualize how a smaller orifice area elevates gradient quadratically.',
    },
    engineeringPerspective: {
      title: 'Shape-Memory Frames & Cyclic Fatigue',
      focusLabel: 'Engineering Lens',
      summary:
        'Materials and fluid-structure mechanics behind transcatheter valve stents.',
      principles: [
        'Superelastic Nitinol undergoes reversible phase transformation during catheter crimping and deployment.',
        'Cobalt-chromium balloon-expandable frames provide high radial stiffness in heavily calcified roots.',
        'Outer sealing cuffs conform to irregular geometry to reduce paravalvular regurgitation.',
      ],
      aiNote:
        'Additional AI explanation (Simulated): Accelerated wear testers cycle prosthetic leaflets to validate fatigue durability under physiological pressure waveforms.',
    },
    flashcards: [
      {
        id: 'fc-cardio-1',
        front: 'What material property makes Nitinol ideal for self-expanding valve stents?',
        back: 'Superelasticity and shape-memory recovery at body temperature after crimping inside a delivery catheter.',
        category: 'Engineering',
      },
      {
        id: 'fc-cardio-2',
        front: 'What is a paravalvular leak?',
        back: 'Backward blood flow passing around the outer sealing rim of a prosthetic valve instead of through the leaflets.',
        category: 'Foundational',
      },
    ],
    quiz: [
      {
        id: 'qz-cardio-1',
        question: 'Which alloy is widely used in self-expanding transcatheter valve frames?',
        options: ['Nitinol (nickel-titanium)', 'Soft copper wire', 'Cast iron'],
        correctIndex: 0,
        explanation:
          'Nitinol’s superelastic phase behavior lets it crimp tightly and expand back to its set geometry inside the aortic root.',
        category: 'Engineering',
      },
      {
        id: 'qz-cardio-2',
        question: 'What happens to the pressure gradient across the aortic valve as stenosis worsens?',
        options: [
          'It increases as the ventricle works harder against a smaller opening.',
          'It drops to zero immediately.',
          'It stays unaffected by orifice area.',
        ],
        correctIndex: 0,
        explanation:
          'Narrowing the outflow orifice increases flow velocity and the transvalvular pressure gradient.',
        category: 'Clinical',
      },
    ],
  },
  {
    id: 'session-resp-2914',
    title: 'Non-Invasive Ventilation Modes & Pressure Waveforms',
    department: 'Respiratory Care',
    audience: 'Medical & Engineering',
    educatorName: 'Dr. Maya Patel',
    educatorRole: 'Consultant Educator',
    dateLabel: 'Dec 18 · Draft Awaiting Review',
    durationSeconds: 485,
    status: 'awaiting_review',
    learnersReached: 0,
    summary:
      'Draft summary from a fictional bedside teaching talk comparing CPAP and BiPAP support, mask seal leakage, and how ventilator flow sensors trigger breath transitions. Requires educator review before students can access it.',
    transcript: [
      {
        id: 'r-t1',
        speaker: 'Dr. Maya Patel',
        timestamp: '00:40',
        text: 'When interpreting a pressure waveform, begin by identifying whether the ventilator is delivering one continuous baseline pressure or alternating inspiratory and expiratory levels.',
      },
      {
        id: 'r-t2',
        speaker: 'Engineering Student',
        timestamp: '02:02',
        text: 'How do flow sensors distinguish patient inspiratory effort from an unintentional mask leak?',
      },
      {
        id: 'r-t3',
        speaker: 'Dr. Maya Patel',
        timestamp: '02:51',
        text: 'Modern leak-compensation algorithms track baseline bias flow continuously, though excessive mask leak still disrupts triggering and patient comfort.',
      },
    ],
    teachingPoints: [
      'CPAP maintains a single continuous positive airway pressure; BiPAP alternates higher IPAP with lower EPAP.',
      'EPAP supports oxygenation and alveolar recruitment, while the IPAP–EPAP difference assists ventilation.',
      'Mask fit and leak compensation are critical for synchronous patient-ventilator interaction.',
    ],
    terminology: [
      {
        id: 'r-term1',
        term: 'Patient-Ventilator Dyssynchrony',
        definition:
          'A mismatch between the timing or flow demand of a patient’s breath and the mechanical breath delivered by the ventilator.',
        context: 'Illustrated using waveform trigger delays during the demo talk.',
        lens: 'common',
      },
      {
        id: 'r-term2',
        term: 'Bias Flow',
        definition:
          'A steady baseline flow moving through the breathing circuit to stabilize pressure and detect inspiratory effort quickly.',
        context: 'Explained as part of leak compensation control loops.',
        lens: 'engineering',
      },
    ],
    questions: [
      {
        id: 'r-q1',
        question: 'Why does mask leak increase work of breathing even if target pressure is programmed accurately?',
        answer:
          'Leaks delay inspiratory trigger detection and can prevent the ventilator from cycling smoothly to expiration.',
        askedBy: 'Medical Student',
      },
    ],
    removedSections: [],
    commonFoundation: {
      overview:
        'Effective non-invasive ventilation couples respiratory physiology with closed-loop pressure and flow sensing at the mask interface.',
      keyConcepts: [
        'Positive airway pressure assists oxygenation and reduces inspiratory work.',
        'Interface fit strongly affects both comfort and sensor accuracy.',
      ],
    },
    medicalPerspective: {
      title: 'Bedside Support & Waveform Reading',
      focusLabel: 'Medical Lens',
      summary: 'Key clinical teaching cues pending doctor verification.',
      principles: [
        'Differentiate CPAP continuous support from BiPAP pressure support differences.',
        'Monitor patient comfort, synchrony, and skin pressure points around the mask.',
      ],
      aiNote:
        'Additional AI explanation (Simulated): Practicing waveform recognition on normal vs. delayed-trigger curves makes bedside troubleshooting intuitive.',
    },
    engineeringPerspective: {
      title: 'Closed-Loop Pressure Control & Leak Detection',
      focusLabel: 'Engineering Lens',
      summary: 'Control-system perspective on non-invasive ventilators.',
      principles: [
        'Flow sensors feed PID-style blower controllers that modulate turbine speed within milliseconds.',
        'Leak estimation separates continuous orifice outflow from transient inspiratory demand.',
      ],
      aiNote:
        'Additional AI explanation (Simulated): Model the mask-airway interface as a parallel resistance-compliance circuit to see why leaks depress delivered pressure.',
    },
    flashcards: [
      {
        id: 'fc-resp-1',
        front: 'What distinguishes BiPAP from CPAP?',
        back: 'BiPAP alternates a higher inspiratory pressure (IPAP) and lower expiratory pressure (EPAP), whereas CPAP maintains one constant pressure.',
        category: 'Clinical',
      },
    ],
    quiz: [
      {
        id: 'qz-resp-1',
        question: 'What often happens when a non-invasive mask has an excessive leak?',
        options: [
          'Triggering delays and patient-ventilator dyssynchrony.',
          'Automatic conversion to oxygen cylinder mode.',
          'Lower airflow noise with better comfort.',
        ],
        correctIndex: 0,
        explanation:
          'Large mask leaks distort flow-trigger signals and reduce synchrony between the patient and blower.',
        category: 'Foundational',
      },
    ],
  },
  {
    id: 'session-surg-8405',
    title: 'Suturing Principles & Absorbable Polymer Degradation',
    department: 'General Surgery',
    audience: 'Medical & Engineering',
    educatorName: 'Dr. Maya Patel',
    educatorRole: 'Consultant Educator',
    dateLabel: 'Dec 11 · Fictional Demo',
    durationSeconds: 510,
    status: 'shared',
    shareCode: 'WL-8405',
    learnersReached: 16,
    summary:
      'A fictional skills-lab discussion linking gentle tissue handling and wound tension distribution with the hydrolysis profiles of synthetic absorbable suture polymers.',
    transcript: [
      {
        id: 's-t1',
        speaker: 'Dr. Maya Patel',
        timestamp: '00:29',
        text: 'Approximating tissue gently matters far more than pulling knots tightly. Excess tension compromises local perfusion along the wound edge.',
      },
      {
        id: 's-t2',
        speaker: 'Engineering Student',
        timestamp: '02:11',
        text: 'Why do monofilament polymers generally resist bacterial wicking better than braided multifilaments?',
      },
      {
        id: 's-t3',
        speaker: 'Dr. Maya Patel',
        timestamp: '02:48',
        text: 'Smooth single strands leave fewer interstitial gaps for fluid and microbes, though braided sutures can feel easier to knot securely during early training.',
      },
    ],
    teachingPoints: [
      'Approximate wound edges without strangulating local capillary perfusion.',
      'Absorbable synthetic sutures lose tensile strength predictably via hydrolysis rather than enzymatic variation.',
      'Monofilament vs. braided geometry trades handling ease against drag and bacterial wicking.',
    ],
    terminology: [
      {
        id: 's-term1',
        term: 'Hydrolysis',
        definition:
          'Chemical breakdown of polymer ester bonds by water molecules, yielding predictable degradation rates.',
        context: 'Explains how synthetic absorbable sutures lose strength over weeks.',
        lens: 'engineering',
      },
      {
        id: 's-term2',
        term: 'Tensile Strength Retention',
        definition:
          'The fraction of a suture’s initial breaking strength remaining over time while tissue heals.',
        context: 'Matched to the healing timeline of the target tissue layer.',
        lens: 'common',
      },
    ],
    questions: [
      {
        id: 's-q1',
        question: 'Why does knot security differ between monofilament and braided sutures?',
        answer:
          'Lower surface friction on smooth monofilaments encourages slippage unless additional careful throws are tied.',
        askedBy: 'Medical Student',
      },
    ],
    removedSections: [],
    commonFoundation: {
      overview:
        'Tissue closure blends delicate surgical technique with predictable biomaterial degradation timelines.',
      keyConcepts: [
        'Suture strength duration should match biological tissue healing rate.',
        'Gentle approximation preserves blood supply at wound margins.',
      ],
    },
    medicalPerspective: {
      title: 'Tissue Handling & Closure Selection',
      focusLabel: 'Medical Lens',
      summary: 'Core surgical teaching concepts reviewed by Dr. Patel.',
      principles: [
        'Match suture caliber and absorption timeline to the tissue layer.',
        'Avoid excessive tension to prevent ischemia and edge necrosis.',
      ],
      aiNote:
        'Additional AI explanation (Simulated): Compare skin, fascia, and mucosal healing timelines when picking absorbable versus non-absorbable options.',
    },
    engineeringPerspective: {
      title: 'Polymer Structure & Surface Tribology',
      focusLabel: 'Engineering Lens',
      summary: 'Degradation kinetics and strand architecture principles.',
      principles: [
        'Synthetic polyesters degrade via bulk hydrolysis at repeatable rates.',
        'Surface coefficient of friction directly determines tissue drag and knot memory.',
      ],
      aiNote:
        'Additional AI explanation (Simulated): Contrast polyglactin vs. polydioxanone polymer crystallinity to see how chain packing slows water diffusion.',
    },
    flashcards: [
      {
        id: 'fc-surg-1',
        front: 'By what primary mechanism do synthetic absorbable sutures degrade?',
        back: 'Predictable chemical hydrolysis of polymer bonds by tissue water.',
        category: 'Engineering',
      },
    ],
    quiz: [
      {
        id: 'qz-surg-1',
        question: 'Why should sutures approximate wound edges gently rather than tightly?',
        options: [
          'Over-tightening restricts local blood flow at the healing margin.',
          'Loose sutures instantly dissolve.',
          'Tight knots prevent hydrolysis.',
        ],
        correctIndex: 0,
        explanation:
          'Excessive tension can compress local capillaries and impair wound healing.',
        category: 'Clinical',
      },
    ],
  },
];

export const COHORT_STUDENTS: CohortStudent[] = [
  {
    id: 'st-1',
    name: 'Alex Okonkwo',
    track: 'Dual Track',
    yearLabel: 'Year 4 · Bioeng & Med',
    sessionsCompleted: 3,
    totalSessions: 3,
    flashcardsMastered: 5,
    avgQuizPercent: 92,
    lastActive: '2 hours ago',
  },
  {
    id: 'st-2',
    name: 'Priya Nair',
    track: 'Medical',
    yearLabel: 'Year 4 · Medicine',
    sessionsCompleted: 3,
    totalSessions: 3,
    flashcardsMastered: 6,
    avgQuizPercent: 96,
    lastActive: 'Yesterday',
  },
  {
    id: 'st-3',
    name: 'Lucas Meyer',
    track: 'Engineering',
    yearLabel: 'MSc · Biomedical Eng',
    sessionsCompleted: 2,
    totalSessions: 3,
    flashcardsMastered: 4,
    avgQuizPercent: 88,
    lastActive: 'Yesterday',
  },
  {
    id: 'st-4',
    name: 'Hannah Kim',
    track: 'Medical',
    yearLabel: 'Year 3 · Medicine',
    sessionsCompleted: 2,
    totalSessions: 3,
    flashcardsMastered: 3,
    avgQuizPercent: 84,
    lastActive: '3 days ago',
  },
  {
    id: 'st-5',
    name: 'Mateo Silva',
    track: 'Engineering',
    yearLabel: 'Year 3 · Materials Eng',
    sessionsCompleted: 2,
    totalSessions: 3,
    flashcardsMastered: 4,
    avgQuizPercent: 90,
    lastActive: '4 days ago',
  },
  {
    id: 'st-6',
    name: 'Claire Dubois',
    track: 'Dual Track',
    yearLabel: 'Year 4 · MedTech Fellow',
    sessionsCompleted: 3,
    totalSessions: 3,
    flashcardsMastered: 6,
    avgQuizPercent: 94,
    lastActive: '5 hours ago',
  },
];

export const DEMO_STUDENTS: DemoStudentProfile[] = [
  {
    id: 'st-1',
    name: 'Alex Okonkwo',
    track: 'Dual Track',
    yearLabel: 'Year 4 · Med & Bioeng',
    avatarInitials: 'AO',
    preferredPerspective: 'common',
  },
  {
    id: 'st-2',
    name: 'Priya Nair',
    track: 'Medical',
    yearLabel: 'Year 4 · Medicine',
    avatarInitials: 'PN',
    preferredPerspective: 'medical',
  },
  {
    id: 'st-3',
    name: 'Lucas Meyer',
    track: 'Engineering',
    yearLabel: 'MSc · Biomedical Eng',
    avatarInitials: 'LM',
    preferredPerspective: 'engineering',
  },
];

export function createEmptyStudentProgress(
  preferredPerspective: StudentProgressState['preferredPerspective'] = 'common'
): StudentProgressState {
  return {
    completedSessionIds: [],
    lastViewedSessionId: 'session-ortho-4082',
    masteredFlashcardIds: [],
    reviewAgainFlashcardIds: [],
    quizScores: {},
    preferredPerspective,
    assistantHistory: {},
    sessionRevision: {},
  };
}

export function createInitialState(): WardLearnState {
  const alexProgress: StudentProgressState = {
    completedSessionIds: ['session-cardio-6120'],
    lastViewedSessionId: 'session-ortho-4082',
    masteredFlashcardIds: ['fc-ortho-1', 'fc-cardio-1'],
    reviewAgainFlashcardIds: ['fc-ortho-3'],
    quizScores: {
      'session-cardio-6120': { correct: 2, total: 2 },
    },
    preferredPerspective: 'common',
    assistantHistory: {},
    sessionRevision: {
      'session-cardio-6120': {
        sessionId: 'session-cardio-6120',
        quizAttempts: 1,
        totalAnswered: 2,
        correctAnswers: 2,
        incorrectAnswers: 0,
        topics: {
          'session-cardio-6120-topic-engineering': {
            topicId: 'session-cardio-6120-topic-engineering',
            topicName: 'Nitinol Frames & Sealing Mechanics',
            sourceSection: 'Engineering Perspective',
            category: 'Engineering',
            attempts: 1,
            correct: 1,
            incorrect: 0,
            consecutiveCorrect: 1,
            missedQuestionIds: [],
            lastOutcome: 'correct',
            lastAttemptAt: '2026-12-18T10:00:00.000Z',
          },
          'session-cardio-6120-topic-clinical': {
            topicId: 'session-cardio-6120-topic-clinical',
            topicName: 'Hemodynamics & Pressure Gradients',
            sourceSection: 'Medical Perspective',
            category: 'Clinical',
            attempts: 1,
            correct: 1,
            incorrect: 0,
            consecutiveCorrect: 1,
            missedQuestionIds: [],
            lastOutcome: 'correct',
            lastAttemptAt: '2026-12-18T10:00:00.000Z',
          },
        },
        missedQuestionIds: [],
        recentAttempts: [],
        visitedPerspectives: ['common', 'medical'],
        lastPracticedAt: '2026-12-18T10:00:00.000Z',
      },
    },
  };

  return {
    role: 'doctor',
    activeStudentId: 'st-1',
    sessions: INITIAL_SESSIONS,
    progress: alexProgress,
    studentProgressById: {
      'st-1': alexProgress,
      'st-2': createEmptyStudentProgress('medical'),
      'st-3': createEmptyStudentProgress('engineering'),
    },
  };
}
