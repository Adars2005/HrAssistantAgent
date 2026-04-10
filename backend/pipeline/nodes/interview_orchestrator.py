from __future__ import annotations

import asyncio
from datetime import datetime, timezone

from backend.integrations.azure_acs import AzureACSClient
from backend.integrations.azure_bot import AzureBotClient
from backend.integrations.azure_openai import AzureRealtimeClient
from backend.pipeline.nodes.proctoring import ProctoringModule


class TeamsConnectionManager:
    def __init__(self, bot_client: AzureBotClient, acs_client: AzureACSClient) -> None:
        self.bot_client = bot_client
        self.acs_client = acs_client

    async def join(self, meeting_url: str) -> None:
        await self.bot_client.join_meeting(meeting_url)
        await self.acs_client.connect_audio(meeting_url)
        await self.acs_client.connect_video(meeting_url)


class ConfidenceClassifier:
    def classify(self, transcript: list[dict]) -> str:
        candidate_turns = [item for item in transcript if item["role"] == "candidate"][:3]
        avg_length = sum(len(item["text"].split()) for item in candidate_turns) / max(len(candidate_turns), 1)
        return "NERVOUS" if avg_length < 14 else "CONFIDENT"


class CoverageTracker:
    def update(self, coverage_areas: list[str], transcript: list[dict]) -> dict[str, str]:
        body = " ".join(item["text"].lower() for item in transcript)
        return {
            area: ("FULLY_COVERED" if area.lower().split()[0] in body else "PARTIALLY_COVERED")
            for area in coverage_areas
        }


class SilenceDetector:
    def __init__(self, threshold_seconds: int = 8) -> None:
        self.threshold_seconds = threshold_seconds

    def detect(self, duration_seconds: int) -> list[dict]:
        return [{"duration": duration_seconds}] if duration_seconds > self.threshold_seconds else []


class TimeManager:
    def should_wrap(self, minute_mark: int) -> bool:
        return minute_mark >= 12


class ConversationEngine:
    def __init__(self, openai_client: AzureRealtimeClient) -> None:
        self.openai_client = openai_client

    async def ask(self, system_prompt: str, transcript: list[dict]) -> str:
        return await self.openai_client.create_text_response(system_prompt, transcript)


class InterviewOrchestratorNode:
    def __init__(
        self,
        connection_manager: TeamsConnectionManager,
        conversation_engine: ConversationEngine,
        confidence_classifier: ConfidenceClassifier,
        coverage_tracker: CoverageTracker,
        silence_detector: SilenceDetector,
        time_manager: TimeManager,
        proctoring_module: ProctoringModule,
    ) -> None:
        self.connection_manager = connection_manager
        self.conversation_engine = conversation_engine
        self.confidence_classifier = confidence_classifier
        self.coverage_tracker = coverage_tracker
        self.silence_detector = silence_detector
        self.time_manager = time_manager
        self.proctoring_module = proctoring_module
        self.question_start = asyncio.Event()
        self.answer_end = asyncio.Event()

    async def run(self, candidate) -> list[dict]:
        await self.connection_manager.join(candidate.meeting_url)
        transcript: list[dict] = []
        persona = candidate.intelligence_brief.get("suggested_opening_tone", "STANDARD")
        for question_index in range(1, 6):
            system_prompt = (
                f"You are a professional interviewer. Candidate: {candidate.name}. Persona: {persona}. "
                f"Use this intelligence_brief: {candidate.intelligence_brief}. "
                "Generate natural interview dialogue without numbered questions."
            )
            ai_text = await self.conversation_engine.ask(system_prompt, transcript or [{"role": "user", "content": "Start interview"}])
            transcript.append({"role": "ai", "text": ai_text, "timestamp": datetime.now(timezone.utc).isoformat()})
            self.question_start.set()
            candidate_text = f"Candidate answer for topic {question_index} based on CV evidence."
            transcript.append({"role": "candidate", "text": candidate_text, "timestamp": datetime.now(timezone.utc).isoformat()})
            self.answer_end.set()
            candidate.proctoring_log.append(await self.proctoring_module.summarize_answer_window(question_index, 45))
            if question_index == 2:
                persona = self.confidence_classifier.classify(transcript)
            if self.time_manager.should_wrap(question_index + 8):
                break
        candidate.interview_transcript = transcript
        candidate.status = "INTERVIEWED"
        return transcript
