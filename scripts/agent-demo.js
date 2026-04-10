import { createDemoBatch } from "../src/services/demo-data.js";
import { ScreeningAgent } from "../src/agent/screening-agent.js";

const batch = createDemoBatch({ template: "Founding AI Engineer" });
const agent = new ScreeningAgent();
const ranked = agent.rankBatch(batch.job, batch.candidates);

const summary = ranked.map((entry) => ({
  rank: entry.rank,
  name: entry.candidate.name,
  score: entry.analysis.evaluation.overallScore,
  verdict: entry.analysis.evaluation.verdict,
  strengths: entry.analysis.evaluation.strengths,
  concerns: entry.analysis.evaluation.concerns,
  persona: entry.analysis.interview.persona.mode,
  authenticityRisk: entry.analysis.authenticity.riskLevel,
}));

console.log(JSON.stringify(
  {
    job: batch.job,
    shortlist: summary.filter((item) => item.verdict === "PROCEED").slice(0, 20),
    fullRanking: summary,
    firstReport: ranked[0]?.report ?? null,
  },
  null,
  2,
));
