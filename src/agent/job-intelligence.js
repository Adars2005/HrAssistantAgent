import { normalize, splitClauses, unique } from "./utils.js";

const SKILL_LIBRARY = [
  "node.js",
  "node",
  "python",
  "llm",
  "rag",
  "voice",
  "realtime",
  "speech",
  "azure",
  "aws",
  "api",
  "microservices",
  "observability",
  "cloud",
  "communication",
  "stakeholder management",
  "teams",
  "graph api",
  "vector search",
  "redis",
  "postgresql",
  "recruiting",
  "hiring",
  "bot framework",
];

function inferPriority(jobText, skill) {
  const body = normalize(jobText);
  if (body.includes(`must have ${skill}`) || body.includes(`required: ${skill}`)) return "must";
  if (body.includes(`nice to have ${skill}`) || body.includes(`preferred: ${skill}`)) return "nice";
  return "must";
}

function inferFocusAreas(mustHaveSkills) {
  const focus = [
    "Role motivation and communication",
    "Hands-on execution depth",
    "Problem solving under constraints",
    "Evidence validation against the CV",
    "Authenticity and consistency checks",
  ];

  if (mustHaveSkills.some((skill) => ["voice", "realtime", "speech"].includes(skill))) {
    focus.splice(1, 0, "Realtime and conversational systems design");
  }
  if (mustHaveSkills.some((skill) => ["azure", "aws", "cloud"].includes(skill))) {
    focus.splice(2, 0, "Production deployment and reliability");
  }
  return unique(focus);
}

export class JobIntelligence {
  analyze(job) {
    const jdText = job?.jdText ?? "";
    const body = normalize(jdText);
    const clauses = splitClauses(jdText);
    const matchedSkills = SKILL_LIBRARY.filter((skill) => body.includes(skill));
    const mustHaveSkills = unique(
      matchedSkills.filter((skill) => inferPriority(jdText, skill) === "must").slice(0, 8),
    );
    const niceToHaveSkills = unique(
      matchedSkills.filter((skill) => inferPriority(jdText, skill) === "nice").slice(0, 6),
    );
    const seniority =
      job?.seniority ??
      (body.includes("senior") ? "Senior" : body.includes("lead") ? "Lead" : "Mid");

    return {
      title: job.title,
      seniority,
      mustHaveSkills: mustHaveSkills.length ? mustHaveSkills : ["communication", "execution", "problem solving"],
      niceToHaveSkills,
      responsibilities: clauses.slice(0, 6),
      focusAreas: inferFocusAreas(mustHaveSkills),
      hiringSignals: [
        "Can explain past projects with specifics",
        "Can connect prior work directly to the role",
        "Shows independent ownership rather than shallow exposure",
        "Maintains consistency between CV claims and interview answers",
      ],
    };
  }
}
