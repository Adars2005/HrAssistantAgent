from __future__ import annotations

from datetime import datetime, timedelta, timezone

from langgraph.graph import END, StateGraph

from backend.integrations.azure_acs import AzureACSClient
from backend.integrations.azure_bot import AzureBotClient
from backend.integrations.azure_openai import AzureRealtimeClient
from backend.integrations.azure_vision import AzureVisionClient
from backend.integrations.claude_api import ClaudeClient
from backend.integrations.cosmos_db import CosmosRepository
from backend.integrations.email_service import EmailService
from backend.integrations.graph_api import GraphAPIClient
from backend.pipeline.nodes.batch_aggregator import BatchAggregator
from backend.pipeline.nodes.context_builder import ContextBuilderNode
from backend.pipeline.nodes.evaluator import EvaluatorNode
from backend.pipeline.nodes.interview_orchestrator import (
    ConfidenceClassifier,
    ConversationEngine,
    CoverageTracker,
    InterviewOrchestratorNode,
    SilenceDetector,
    TeamsConnectionManager,
    TimeManager,
)
from backend.pipeline.nodes.proctoring import ProctoringModule
from backend.pipeline.nodes.report_generator import ReportGeneratorNode
from backend.pipeline.nodes.scheduler import SchedulerNode
from backend.pipeline.state import PipelineState
from backend.utils.pdf_generator import PDFGenerator


class ScreeningGraph:
    def __init__(self, repository: CosmosRepository) -> None:
        claude = ClaudeClient()
        email = EmailService()
        self.context_builder = ContextBuilderNode(claude)
        self.scheduler = SchedulerNode(GraphAPIClient(), email)
        self.interview_orchestrator = InterviewOrchestratorNode(
            TeamsConnectionManager(AzureBotClient(), AzureACSClient()),
            ConversationEngine(AzureRealtimeClient()),
            ConfidenceClassifier(),
            CoverageTracker(),
            SilenceDetector(),
            TimeManager(),
            ProctoringModule(AzureVisionClient()),
        )
        self.evaluator = EvaluatorNode(claude)
        self.report_generator = ReportGeneratorNode(PDFGenerator())
        self.batch_aggregator = BatchAggregator(email)
        self.repository = repository

    async def _context_builder(self, state: PipelineState) -> PipelineState:
        state.candidate.intelligence_brief = await self.context_builder.run(state.candidate)
        state.candidate.status = "BRIEFED"
        await self.repository.upsert_candidate(state.candidate)
        return state

    async def _scheduler(self, state: PipelineState) -> PipelineState:
        slot = datetime.now(timezone.utc) + timedelta(hours=1)
        await self.scheduler.run(state.candidate, slot)
        await self.repository.upsert_candidate(state.candidate)
        return state

    async def _interview(self, state: PipelineState) -> PipelineState:
        await self.interview_orchestrator.run(state.candidate)
        await self.repository.upsert_candidate(state.candidate)
        return state

    async def _evaluator(self, state: PipelineState) -> PipelineState:
        await self.evaluator.run(state.candidate)
        await self.repository.upsert_candidate(state.candidate)
        return state

    async def _report(self, state: PipelineState) -> PipelineState:
        await self.report_generator.run(state.candidate)
        state.candidate.status = "COMPLETE"
        await self.repository.upsert_candidate(state.candidate)
        return state

    async def prepare_candidate(self, candidate, job) -> None:
        state = PipelineState(candidate=candidate, job=job)
        state = await self._context_builder(state)
        state = await self._scheduler(state)

    async def finalize_candidate(self, candidate, job) -> None:
        state = PipelineState(candidate=candidate, job=job)
        state = await self._evaluator(state)
        state = await self._report(state)

    async def aggregate_job(self, job, candidates: list) -> list[dict]:
        return await self.batch_aggregator.run(job, candidates)

    def compile(self):
        graph = StateGraph(PipelineState)
        graph.add_node("context_builder", self._context_builder)
        graph.add_node("scheduler", self._scheduler)
        graph.add_node("interview_orchestrator", self._interview)
        graph.add_node("evaluator", self._evaluator)
        graph.add_node("report_generator", self._report)
        graph.set_entry_point("context_builder")
        graph.add_edge("context_builder", "scheduler")
        graph.add_edge("scheduler", "interview_orchestrator")
        graph.add_edge("interview_orchestrator", "evaluator")
        graph.add_edge("evaluator", "report_generator")
        graph.add_edge("report_generator", END)
        return graph.compile()
