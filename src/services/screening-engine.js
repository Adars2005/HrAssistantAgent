import { ScreeningAgent } from "../agent/screening-agent.js";

function uid(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export class ScreeningEngine {
  constructor(store, { onChange }) {
    this.store = store;
    this.onChange = onChange;
    this.agent = new ScreeningAgent();
  }

  async createBatch(batch) {
    const run = {
      id: uid("run"),
      source: batch.source,
      status: "draft",
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      jobId: batch.job.id,
      candidateIds: batch.candidates.map((candidate) => candidate.id),
      shortlist: [],
      reportIds: [],
    };

    this.store.jobs.push(batch.job);
    this.store.batches.push({
      id: uid("batch"),
      runId: run.id,
      jobId: batch.job.id,
      candidateIds: run.candidateIds,
    });
    this.store.candidates.push(
      ...batch.candidates.map((candidate) => ({
        ...candidate,
        runId: run.id,
        status: "queued",
        analysis: null,
        scorecard: null,
        reportId: null,
      })),
    );
    this.store.runs.unshift(run);
    this.store.reports = this.store.reports ?? [];
    await this.onChange();
    return run;
  }

  async startRun(runId) {
    const run = this.store.runs.find((entry) => entry.id === runId);
    if (!run) return null;

    const job = this.store.jobs.find((entry) => entry.id === run.jobId);
    const candidates = this.store.candidates.filter((entry) => entry.runId === runId);
    run.status = "running";
    run.startedAt = new Date().toISOString();

    const ranked = this.agent.rankBatch(job, candidates);

    ranked.forEach((entry) => {
      const candidate = candidates.find((item) => item.id === entry.candidate.id);
      candidate.status = "completed";
      candidate.analysis = entry.analysis;
      candidate.scorecard = entry.analysis.evaluation;
      candidate.reportId = entry.report.id;
      this.store.reports.push(entry.report);
      run.reportIds.push(entry.report.id);
    });

    run.shortlist = ranked
      .filter((entry) => entry.analysis.evaluation.verdict === "PROCEED")
      .slice(0, 20)
      .map((entry, index) => ({
        rank: index + 1,
        candidateId: entry.candidate.id,
        name: entry.candidate.name,
        score: entry.analysis.evaluation.overallScore,
        verdict: entry.analysis.evaluation.verdict,
      }));

    run.status = "completed";
    run.completedAt = new Date().toISOString();
    await this.onChange();
    return run;
  }

  getReport(reportId) {
    return (this.store.reports ?? []).find((entry) => entry.id === reportId) ?? null;
  }

  getDashboardState() {
    return {
      runs: this.store.runs.map((run) => {
        const job = this.store.jobs.find((entry) => entry.id === run.jobId);
        const candidates = this.store.candidates.filter((entry) => entry.runId === run.id);
        return {
          ...run,
          job,
          candidates,
          reports: (this.store.reports ?? []).filter((report) => run.reportIds.includes(report.id)),
        };
      }),
    };
  }
}
