import { clamp } from "./utils.js";

export class AuthenticityEngine {
  assess(candidate, interview, profile) {
    const video = candidate.videoSignals ?? {};
    const gazeScore = video.gazeScore ?? clamp(interview.avgConfidence - 5, 60, 92);
    const postureScore = video.postureScore ?? clamp(interview.avgConfidence - 2, 62, 94);
    const latencyPenalty = interview.silenceEvents * 6;
    const cvConsistencyScore = clamp(
      65 + profile.matchedMustHave.length * 4 - profile.skillGaps.length * 3,
      40,
      95,
    );
    const authenticityScore = clamp(
      Math.round(gazeScore * 0.25 + postureScore * 0.2 + cvConsistencyScore * 0.55 - latencyPenalty),
      35,
      97,
    );

    let riskLevel = "low";
    if (authenticityScore < 58) riskLevel = "high";
    else if (authenticityScore < 72) riskLevel = "medium";

    return {
      gazeScore,
      postureScore,
      cvConsistencyScore,
      silenceEvents: interview.silenceEvents,
      authenticityScore,
      riskLevel,
      evidence: [
        riskLevel === "low"
          ? "Video and verbal behavior stayed broadly stable during the session."
          : "The interview showed some instability that should be re-validated in the next round.",
        profile.skillGaps.length
          ? "Some JD requirements still lacked strong firsthand evidence."
          : "The candidate was able to defend most material claims from the CV.",
      ],
    };
  }
}
