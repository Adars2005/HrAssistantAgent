import { average, clamp, normalize, unique } from "./utils.js";

function buildPersona(profile) {
  if (profile.riskFlags.length >= 2) {
    return {
      mode: "supportive-probing",
      style: "calm, encouraging, then very specific validation of evidence",
    };
  }
  if (profile.seniorityFit === "aligned") {
    return {
      mode: "technical-direct",
      style: "fast, structured, and comfortable challenging weak explanations",
    };
  }
  return {
    mode: "balanced",
    style: "friendly, structured, and depth-oriented",
  };
}

function agendaItem(topic, category, priority, evidenceWanted) {
  return {
    topic,
    category,
    priority,
    evidenceWanted,
    asked: 0,
    covered: false,
    score: 0,
    notes: [],
  };
}

function buildAgenda(jobIntelligence, profile) {
  const agenda = [
    agendaItem("role motivation", "opening", 100, "clear motivation and summary of fit"),
    ...profile.skillGaps.slice(0, 2).map((skill, index) =>
      agendaItem(skill, "gap-validation", 95 - index * 2, `specific evidence for ${skill}`),
    ),
    ...profile.matchedMustHave.slice(0, 4).map((skill, index) =>
      agendaItem(skill, "core-skill", 88 - index * 2, `hands-on example using ${skill}`),
    ),
    ...jobIntelligence.focusAreas.slice(0, 4).map((focus, index) =>
      agendaItem(focus, "focus-area", 76 - index * 2, focus.toLowerCase()),
    ),
    agendaItem("authenticity check", "authenticity", 68, "timeline and concrete details not copied from CV"),
    agendaItem("candidate questions", "closing", 40, "thoughtful role-specific questions"),
  ];

  return unique(agenda.map((item) => JSON.stringify(item))).map((item) => JSON.parse(item));
}

function buildQuestion(session, item) {
  const introPrefix =
    session.persona.mode === "supportive-probing"
      ? "Take a moment and walk me through"
      : "Walk me through";

  if (item.category === "opening") {
    return `${introPrefix} why this role is the right next step for you, and summarize the strongest evidence that you fit it.`;
  }
  if (item.category === "gap-validation") {
    return `Your CV does not fully prove ${item.topic} yet. Tell me about a real project where you used it directly, what you owned, and what outcome you produced.`;
  }
  if (item.category === "core-skill") {
    return `Tell me about a project where ${item.topic} was central to the delivery. What decisions did you personally make, and what tradeoffs did you manage?`;
  }
  if (item.category === "authenticity") {
    return "Pick one project from your CV and explain one implementation detail, one constraint, and one mistake you made that is not written on the resume.";
  }
  if (item.category === "closing") {
    return "What questions do you have about the role, and what would you want to validate before joining?";
  }
  return `Walk me through a real example that proves your depth in ${String(item.topic).toLowerCase()}.`;
}

function findAgendaItem(session, topic) {
  return session.agenda.find((item) => item.topic === topic) ?? null;
}

function chooseNextAgendaItem(session) {
  const remaining = session.agenda
    .filter((item) => !item.covered || item.asked === 0)
    .sort((left, right) => right.priority - left.priority || left.asked - right.asked);

  return remaining[0] ?? agendaItem("candidate questions", "closing", 0, "questions");
}

function simulateCandidateAnswer(candidate, profile, question, item, turnIndex) {
  const strongMatch = profile.matchedMustHave.includes(item.topic);
  const weakSpot = profile.skillGaps.includes(item.topic) || item.category === "gap-validation";
  const anchor = profile.projectEvidence[turnIndex % Math.max(1, profile.projectEvidence.length)] ?? candidate.cvText;
  const years = profile.yearsOfExperience ? `${profile.yearsOfExperience} years` : "my recent work";

  if (item.category === "opening") {
    return `I am interested because this role sits at the intersection of AI systems and business impact. Over ${years}, I have worked on ${anchor}, and that is the closest evidence for why I can contribute quickly here.`;
  }
  if (item.category === "authenticity") {
    return `One detail not obvious from my CV is that during ${anchor}, I had to simplify the architecture after early latency issues. My mistake was over-designing the first version before I had enough production traffic data.`;
  }
  if (item.category === "closing") {
    return "I would want to understand the product roadmap, how success is measured in the first 90 days, and how much ownership this role has over architecture decisions.";
  }
  if (strongMatch) {
    return `In ${anchor}, I personally owned the key decisions around ${item.topic}. I chose an approach based on delivery speed, reliability, and stakeholder constraints, then measured the outcome after launch.`;
  }
  if (weakSpot) {
    return `I have touched ${item.topic}, though not always as the primary owner. My closest example is ${anchor}, where I contributed to the implementation and learned the tradeoffs, but I would still want to go deeper in a role like this.`;
  }
  return `A relevant example is ${anchor}. I worked through the constraints, aligned with the team, and connected the solution back to the business goal.`;
}

function analyzeAnswer(answer, item, profile) {
  const body = normalize(answer);
  const mentionsOwnership = ["i built", "i led", "i owned", "i chose", "i decided", "i implemented"].some((phrase) =>
    body.includes(phrase),
  );
  const mentionsMetrics = /\b\d+\b/.test(answer);
  const mentionsConstraint = ["constraint", "tradeoff", "latency", "reliability", "deadline", "stakeholder"].some((term) =>
    body.includes(term),
  );
  const matchesKnownEvidence = profile.credibilityAnchors.some((anchor) => body.includes(normalize(anchor)));
  const specificity = clamp(
    45 +
      (mentionsOwnership ? 18 : 0) +
      (mentionsMetrics ? 12 : 0) +
      (mentionsConstraint ? 10 : 0) +
      (matchesKnownEvidence ? 10 : 0),
    35,
    95,
  );
  const roleFitSignal = clamp(
    48 +
      (profile.matchedMustHave.includes(item.topic) ? 20 : 0) +
      (item.category === "opening" ? 12 : 0) -
      (profile.skillGaps.includes(item.topic) ? 10 : 0),
    30,
    90,
  );
  const confidence = clamp(Math.round(specificity * 0.55 + roleFitSignal * 0.45), 35, 95);
  const followUpRequired =
    specificity < 68 || (!mentionsOwnership && item.category !== "closing") || item.category === "gap-validation";

  return {
    specificity,
    roleFitSignal,
    confidence,
    followUpRequired,
    evidenceStrength: specificity >= 75 ? "strong" : specificity >= 60 ? "moderate" : "weak",
    notes: [
      mentionsOwnership ? "Candidate described personal ownership." : "Ownership remained somewhat vague.",
      mentionsConstraint ? "Answer acknowledged delivery tradeoffs." : "Tradeoff reasoning was limited.",
      matchesKnownEvidence ? "Answer stayed consistent with known CV evidence." : "Answer introduced limited reusable evidence.",
    ],
  };
}

function buildFollowUpQuestion(previousTurn) {
  return `Stay on ${previousTurn.topic}. I want one concrete implementation detail, one decision you personally made, and one measurable result.`;
}

function updateCoverage(session, turn) {
  const item = findAgendaItem(session, turn.topic);
  if (!item) return;
  item.asked += 1;
  item.score = Math.max(item.score, turn.analysis.confidence);
  item.covered = turn.analysis.confidence >= 68 || item.asked >= 2;
  item.notes.push(...turn.analysis.notes);
}

function computeCoverage(session) {
  return session.agenda.map((item) => ({
    topic: item.topic,
    category: item.category,
    status: item.covered ? "covered" : item.asked ? "partial" : "not_reached",
    score: item.score,
  }));
}

export class InterviewOrchestrator {
  createSession(job, candidate, jobIntelligence, profile) {
    const persona = buildPersona(profile);
    return {
      meetingType: "video-interview",
      jobId: job.id,
      candidateId: candidate.id,
      persona,
      agenda: buildAgenda(jobIntelligence, profile),
      phase: "opening",
      turns: [],
      startedAtTurn: 0,
    };
  }

  getNextQuestion(session) {
    if (session.phase === "complete") {
      return null;
    }

    const lastTurn = session.turns.at(-1);
    if (
      lastTurn?.analysis.followUpRequired &&
      lastTurn.category !== "follow-up" &&
      !lastTurn.followUpAsked
    ) {
      return {
        id: `q_${session.turns.length + 1}`,
        topic: lastTurn.topic,
        category: "follow-up",
        text: buildFollowUpQuestion(lastTurn),
      };
    }

    const item = chooseNextAgendaItem(session);
    const shouldClose = session.turns.length >= 9 && session.agenda.filter((entry) => !entry.covered).length <= 2;
    if (shouldClose && item.category !== "closing") {
      const closing = findAgendaItem(session, "candidate questions") ?? agendaItem("candidate questions", "closing", 0, "questions");
      return {
        id: `q_${session.turns.length + 1}`,
        topic: closing.topic,
        category: closing.category,
        text: buildQuestion(session, closing),
      };
    }

    return {
      id: `q_${session.turns.length + 1}`,
      topic: item.topic,
      category: item.category,
      text: buildQuestion(session, item),
    };
  }

  recordAnswer(session, question, answer, profile) {
    const analysis = analyzeAnswer(answer, question, profile);
    const turn = {
      id: `turn_${session.turns.length + 1}`,
      topic: question.topic,
      category: question.category,
      question: question.text,
      answer,
      analysis,
      latencyMs: analysis.followUpRequired ? 2300 : 1200,
      followUpAsked: false,
    };

    session.turns.push(turn);
    if (question.category !== "follow-up") {
      updateCoverage(session, turn);
    } else {
      const original = findAgendaItem(session, question.topic);
      if (original) {
        original.asked += 1;
        original.score = Math.max(original.score, turn.analysis.confidence);
        original.covered = turn.analysis.confidence >= 68 || original.asked >= 2;
        original.notes.push(...turn.analysis.notes);
      }
    }

    if (session.turns.length === 1) session.phase = "deep-dive";
    if (session.turns.length >= 10 || question.category === "closing") session.phase = "complete";

    return turn;
  }

  run(job, candidate, jobIntelligence, profile) {
    const session = this.createSession(job, candidate, jobIntelligence, profile);

    while (session.phase !== "complete") {
      const question = this.getNextQuestion(session);
      if (!question) break;
      const answer = simulateCandidateAnswer(candidate, profile, question.text, question, session.turns.length);
      this.recordAnswer(session, question, answer, profile);
    }

    const turns = session.turns.map((turn) => ({
      questionId: turn.id,
      topic: turn.topic,
      category: turn.category,
      question: turn.question,
      answer: turn.answer,
      followUpIntent: turn.analysis.followUpRequired ? "probe_for_specifics" : "advance_depth",
      confidence: turn.analysis.confidence,
      latencyMs: turn.latencyMs,
      analysis: turn.analysis,
    }));

    return {
      meetingType: session.meetingType,
      durationMinutes: clamp(8 + Math.round(turns.length * 0.8), 10, 15),
      persona: session.persona,
      phase: session.phase,
      agenda: session.agenda,
      questions: turns.map((turn) => ({
        id: turn.questionId,
        topic: turn.topic,
        category: turn.category,
        question: turn.question,
      })),
      turns,
      coverage: computeCoverage(session),
      avgConfidence: Math.round(average(turns.map((turn) => turn.confidence))),
      silenceEvents: turns.filter((turn) => turn.latencyMs > 2000).length,
      authenticityPrompts: [
        "Ask for one implementation detail not present on the CV",
        "Cross-check timeline consistency across projects",
        "Probe for tradeoffs and measurable results",
      ],
      closingSummary:
        turns.at(-1)?.category === "closing"
          ? "Interview closed after coverage of the highest-priority topics."
          : "Interview stopped after exhausting the planned turn budget.",
    };
  }
}
