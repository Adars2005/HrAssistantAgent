const roleTemplates = {
  "Founding AI Engineer": {
    title: "Founding AI Engineer",
    location: "Bengaluru",
    seniority: "Senior",
    jdText:
      "Build production-grade conversational AI systems. Must have Node.js or Python, LLM orchestration, realtime voice systems, cloud deployment, API design, observability, and strong stakeholder communication. Nice to have: Azure OpenAI, Teams integration, vector search, hiring tech.",
    candidates: [
      [
        "Aarav Menon",
        "aarav@example.com",
        "8 years in backend and AI platforms. Built voice interview agent for internal recruiting with Node.js, Python, OpenAI APIs, speech pipelines, Redis queues, scoring rubrics, and Azure deployment. Led cross-functional delivery with product and HR stakeholders.",
      ],
      [
        "Naina Kapoor",
        "naina@example.com",
        "5 years in frontend engineering. Strong React and design systems. Some chatbot experience but limited backend ownership and no voice or hiring workflow exposure.",
      ],
      [
        "Vihaan Shah",
        "vihaan@example.com",
        "9 years in platform engineering. Built event-driven systems on Azure, strong Python, observability, distributed jobs, and document pipelines. Limited direct realtime voice work but very strong architecture depth.",
      ],
      [
        "Sara Joseph",
        "sara@example.com",
        "6 years in talent operations automation. Built ATS integrations, scheduling bots, interview analytics dashboards, and candidate comms tooling. Moderate coding depth in Python and Graph API.",
      ],
      [
        "Kabir Rao",
        "kabir@example.com",
        "7 years in ML engineering. Experience with vector search, RAG, model evaluation, and summarization. Less experience with full-stack systems and little evidence of stakeholder-facing delivery.",
      ],
    ],
  },
};

function uid(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createDemoBatch({ template = "Founding AI Engineer" } = {}) {
  const config = roleTemplates[template] ?? roleTemplates["Founding AI Engineer"];
  return {
    source: "demo",
    job: {
      id: uid("job"),
      title: config.title,
      location: config.location,
      seniority: config.seniority,
      jdText: config.jdText,
    },
    candidates: config.candidates.map(([name, email, cvText]) => ({
      id: uid("cand"),
      name,
      email,
      cvText,
    })),
  };
}

export function normalizeBatchInput(payload) {
  const job = payload?.job ?? {};
  const candidates = Array.isArray(payload?.candidates) ? payload.candidates : [];

  return {
    source: "manual",
    job: {
      id: job.id ?? uid("job"),
      title: job.title ?? "Untitled Role",
      location: job.location ?? "Remote",
      seniority: job.seniority ?? "Mid",
      jdText: job.jdText ?? "",
    },
    candidates: candidates.map((candidate, index) => ({
      id: candidate.id ?? uid(`cand${index}`),
      name: candidate.name ?? `Candidate ${index + 1}`,
      email: candidate.email ?? `candidate${index + 1}@example.com`,
      cvText: candidate.cvText ?? "",
      videoSignals: candidate.videoSignals ?? {},
    })),
  };
}
