from __future__ import annotations

from typing import Any

from backend.integrations.claude_api import ClaudeClient


class ContextBuilderNode:
    def __init__(self, claude_client: ClaudeClient) -> None:
        self.claude_client = claude_client

    async def run(self, candidate) -> dict[str, Any]:
        system_prompt = (
            "You are a senior technical recruiter building an interview brief. "
            "Do not generate interview questions. Return strict JSON only."
        )
        user_prompt = f"""
JOB DESCRIPTION:
{candidate.jd_text}

CANDIDATE CV:
{candidate.cv_text}

Build intelligence_brief with fields:
jd_must_haves, jd_nice_to_haves, cv_jd_gap_analysis, cv_projects_to_probe,
red_flags, coverage_areas, candidate_background_summary, suggested_opening_tone
"""
        return await self.claude_client.structured_json(system_prompt, user_prompt)
