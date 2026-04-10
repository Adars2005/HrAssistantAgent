import { uid } from "./utils.js";

export class ReportBuilder {
  build(job, candidate, jobIntelligence, profile, interview, authenticity, evaluation, rank) {
    return {
      id: uid("report"),
      candidateId: candidate.id,
      title: `${candidate.name} Assessment Report`,
      verdict: evaluation.verdict,
      rank,
      confidenceScore: evaluation.confidenceScore,
      executiveSummary:
        evaluation.verdict === "PROCEED"
          ? `${candidate.name} is a strong screening match for ${job.title}. The interview indicates credible hands-on execution, sufficient coverage of the core JD requirements, and acceptable authenticity confidence for the next round.`
          : evaluation.verdict === "HOLD"
            ? `${candidate.name} shows partial alignment with ${job.title}, but the signal quality is mixed. The profile is not an automatic reject, though several gaps still need direct human validation.`
            : `${candidate.name} does not currently clear the screening bar for ${job.title}. The interview and evidence review surfaced too many gaps relative to the role requirements.`,
      jobIntelligence,
      candidateProfile: profile,
      interviewSummary: {
        persona: interview.persona,
        durationMinutes: interview.durationMinutes,
        agenda: interview.agenda.map((item) => ({
          topic: item.topic,
          category: item.category,
          priority: item.priority,
          covered: item.covered,
          score: item.score,
        })),
        sampleTurns: interview.turns.slice(0, 6),
        coverage: interview.coverage,
        closingSummary: interview.closingSummary,
      },
      authenticity,
      scorecard: evaluation,
    };
  }
}
