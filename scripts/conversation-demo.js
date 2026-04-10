import { createDemoBatch } from "../src/services/demo-data.js";
import { ScreeningAgent } from "../src/agent/screening-agent.js";

const batch = createDemoBatch({ template: "Founding AI Engineer" });
const candidate = batch.candidates[0];
const agent = new ScreeningAgent();
const analysis = agent.analyzeCandidate(batch.job, candidate);

console.log(JSON.stringify(
  {
    candidate: {
      id: candidate.id,
      name: candidate.name,
      email: candidate.email,
    },
    persona: analysis.interview.persona,
    agenda: analysis.interview.agenda.map((item) => ({
      topic: item.topic,
      category: item.category,
      priority: item.priority,
      covered: item.covered,
      score: item.score,
    })),
    transcript: analysis.interview.turns.map((turn, index) => ({
      turn: index + 1,
      topic: turn.topic,
      category: turn.category,
      question: turn.question,
      answer: turn.answer,
      confidence: turn.confidence,
      followUpIntent: turn.followUpIntent,
      analysis: turn.analysis,
    })),
    evaluation: analysis.evaluation,
  },
  null,
  2,
));
