import { clamp } from "./utils.js";

export class EvaluationEngine {
  evaluate(job, candidate, jobIntelligence, profile, interview, authenticity) {
    const mustHaveCoverage = Math.round(
      (profile.matchedMustHave.length / Math.max(jobIntelligence.mustHaveSkills.length, 1)) * 100,
    );
    const niceToHaveCoverage = Math.round(
      (profile.matchedNiceToHave.length / Math.max(jobIntelligence.niceToHaveSkills.length || 1, 1)) * 100,
    );
    const technicalDepth = clamp(
      Math.round(mustHaveCoverage * 0.6 + interview.avgConfidence * 0.4),
      0,
      100,
    );
    const ownershipScore = clamp(
      55 + profile.projectEvidence.length * 8 + (profile.seniorityFit === "aligned" ? 10 : 0),
      0,
      100,
    );
    const communicationScore = clamp(interview.avgConfidence + 4 - interview.silenceEvents * 4, 0, 100);
    const roleFitScore = clamp(
      Math.round(technicalDepth * 0.55 + ownershipScore * 0.25 + niceToHaveCoverage * 0.2),
      0,
      100,
    );
    const overallScore = clamp(
      Math.round(
        technicalDepth * 0.35 +
          ownershipScore * 0.2 +
          communicationScore * 0.15 +
          roleFitScore * 0.15 +
          authenticity.authenticityScore * 0.15,
      ),
      0,
      100,
    );

    const verdict = overallScore >= 68 ? "PROCEED" : overallScore >= 58 ? "HOLD" : "DO_NOT_PROCEED";

    return {
      verdict,
      overallScore,
      confidenceScore: overallScore,
      dimensionScores: {
        technicalDepth,
        ownershipScore,
        communicationScore,
        roleFitScore,
        authenticityScore: authenticity.authenticityScore,
      },
      strengths: [
        ...profile.matchedMustHave.slice(0, 3),
        ...(profile.projectEvidence[0] ? ["project specificity"] : []),
        authenticity.riskLevel === "low" ? "credible delivery narrative" : null,
      ].filter(Boolean),
      concerns: [
        ...profile.skillGaps.slice(0, 3),
        ...profile.riskFlags.slice(0, 2),
        authenticity.riskLevel !== "low" ? "needs stronger authenticity verification" : null,
      ].filter(Boolean),
      rationale: [
        `${candidate.name} matched ${profile.matchedMustHave.length} of ${jobIntelligence.mustHaveSkills.length} core requirements for ${job.title}.`,
        `Interview depth landed at ${interview.avgConfidence}% with ${interview.silenceEvents} higher-latency moments.`,
        `Authenticity risk was assessed as ${authenticity.riskLevel}.`,
      ],
      recommendedNextRoundFocus:
        verdict === "PROCEED"
          ? "Stress-test architecture choices, live debugging style, and stakeholder judgment."
          : verdict === "HOLD"
            ? "Run one human-led validation round focused on weak JD areas."
            : "Do not progress unless there is an exceptional market reason.",
    };
  }
}
