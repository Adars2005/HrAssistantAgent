from __future__ import annotations

from backend.integrations.claude_api import ClaudeClient


class EvaluatorNode:
    def __init__(self, claude_client: ClaudeClient) -> None:
        self.claude_client = claude_client

    async def transcript_pass(self, candidate) -> dict:
        system_prompt = "You are a senior technical interview analyst. Return strict JSON."
        user_prompt = f"INTELLIGENCE BRIEF:\n{candidate.intelligence_brief}\n\nRAW TRANSCRIPT:\n{candidate.interview_transcript}"
        return await self.claude_client.structured_json(system_prompt, user_prompt)

    async def score_pass(self, candidate, structured_transcript: dict) -> dict:
        system_prompt = "You are a senior technical recruiter scoring a candidate interview. Return strict JSON."
        user_prompt = f"""
JD:
{candidate.jd_text}

CV:
{candidate.cv_text}

INTELLIGENCE BRIEF:
{candidate.intelligence_brief}

STRUCTURED TRANSCRIPT:
{structured_transcript}

PROCTORING:
{candidate.proctoring_log}

Return scorecard JSON exactly with:
verdict, confidence_score, technical_scores, behavioural_scores, strengths,
concerns, coverage_map, verbatim_highlights, next_round_focus, integrity_summary
"""
        return await self.claude_client.structured_json(system_prompt, user_prompt)

    async def run(self, candidate) -> dict:
        structured = await self.transcript_pass(candidate)
        scorecard = await self.score_pass(candidate, structured)
        candidate.scorecard = scorecard
        candidate.status = "EVALUATED"
        return scorecard
