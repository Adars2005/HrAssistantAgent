import { extractYears, keywordMatches, normalize, splitClauses, unique } from "./utils.js";

const PROJECT_HINTS = ["built", "led", "designed", "launched", "deployed", "improved", "owned", "created"];
const RISK_HINTS = ["familiar with", "exposed to", "supported", "assisted", "helped", "various"];

export class CandidateProfiler {
  analyze(candidate, jobIntelligence) {
    const cvText = candidate?.cvText ?? "";
    const clauses = splitClauses(cvText);
    const matchedMustHave = keywordMatches(cvText, jobIntelligence.mustHaveSkills);
    const matchedNiceToHave = keywordMatches(cvText, jobIntelligence.niceToHaveSkills);
    const explicitProjects = clauses.filter((clause) =>
      PROJECT_HINTS.some((hint) => normalize(clause).includes(hint)),
    );
    const riskFlags = unique([
      matchedMustHave.length < Math.ceil(jobIntelligence.mustHaveSkills.length / 2)
        ? "CV covers less than half of the critical skills in the JD."
        : null,
      explicitProjects.length < 2 ? "CV does not provide enough project-level detail." : null,
      clauses.some((clause) => RISK_HINTS.some((hint) => normalize(clause).includes(hint)))
        ? "Some claims are phrased passively and need deeper validation."
        : null,
    ]);

    return {
      yearsOfExperience: extractYears(cvText),
      matchedMustHave,
      matchedNiceToHave,
      skillGaps: jobIntelligence.mustHaveSkills.filter((skill) => !matchedMustHave.includes(skill)),
      projectEvidence: explicitProjects.slice(0, 5),
      credibilityAnchors: unique([...matchedMustHave, ...matchedNiceToHave, ...explicitProjects.slice(0, 2)]).slice(0, 6),
      riskFlags,
      seniorityFit:
        jobIntelligence.seniority === "Senior" && extractYears(cvText) >= 6
          ? "aligned"
          : extractYears(cvText) >= 3
            ? "stretch"
            : "below",
    };
  }
}
