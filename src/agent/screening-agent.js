import { JobIntelligence } from "./job-intelligence.js";
import { CandidateProfiler } from "./candidate-profiler.js";
import { InterviewOrchestrator } from "./interview-orchestrator.js";
import { AuthenticityEngine } from "./authenticity-engine.js";
import { EvaluationEngine } from "./evaluation-engine.js";
import { ReportBuilder } from "./report-builder.js";

export class ScreeningAgent {
  constructor() {
    this.jobIntelligence = new JobIntelligence();
    this.candidateProfiler = new CandidateProfiler();
    this.interviewOrchestrator = new InterviewOrchestrator();
    this.authenticityEngine = new AuthenticityEngine();
    this.evaluationEngine = new EvaluationEngine();
    this.reportBuilder = new ReportBuilder();
  }

  analyzeCandidate(job, candidate) {
    const jobIntelligence = this.jobIntelligence.analyze(job);
    const candidateProfile = this.candidateProfiler.analyze(candidate, jobIntelligence);
    const interview = this.interviewOrchestrator.run(job, candidate, jobIntelligence, candidateProfile);
    const authenticity = this.authenticityEngine.assess(candidate, interview, candidateProfile);
    const evaluation = this.evaluationEngine.evaluate(
      job,
      candidate,
      jobIntelligence,
      candidateProfile,
      interview,
      authenticity,
    );

    return {
      jobIntelligence,
      candidateProfile,
      interview,
      authenticity,
      evaluation,
    };
  }

  rankBatch(job, candidates) {
    const analyzed = candidates.map((candidate) => ({
      candidate,
      analysis: this.analyzeCandidate(job, candidate),
    }));

    const ranked = [...analyzed].sort(
      (left, right) => right.analysis.evaluation.overallScore - left.analysis.evaluation.overallScore,
    );

    return ranked.map((entry, index) => ({
      ...entry,
      rank: index + 1,
      report: this.reportBuilder.build(
        job,
        entry.candidate,
        entry.analysis.jobIntelligence,
        entry.analysis.candidateProfile,
        entry.analysis.interview,
        entry.analysis.authenticity,
        entry.analysis.evaluation,
        index + 1,
      ),
    }));
  }
}
