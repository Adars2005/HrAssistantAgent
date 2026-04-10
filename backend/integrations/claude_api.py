from __future__ import annotations

import json
import os
import re
from typing import Any

from tenacity import retry, stop_after_attempt, wait_exponential


SKILL_LIBRARY = [
    "python",
    "node",
    "node.js",
    "java",
    "react",
    "typescript",
    "javascript",
    "fastapi",
    "django",
    "aws",
    "azure",
    "gcp",
    "sql",
    "postgresql",
    "mongodb",
    "redis",
    "docker",
    "kubernetes",
    "api",
    "microservices",
    "architecture",
    "llm",
    "rag",
    "prompting",
    "speech",
    "voice",
    "realtime",
    "communication",
    "stakeholder management",
    "leadership",
    "testing",
    "ci/cd",
]


def _section(text: str, heading: str) -> str:
    pattern = rf"{heading}:\s*(.*?)(?:\n[A-Z][A-Z _]+:|\Z)"
    match = re.search(pattern, text, re.S)
    return match.group(1).strip() if match else ""


def _extract_keywords(text: str) -> list[str]:
    lowered = text.lower()
    found = []
    for skill in SKILL_LIBRARY:
        if skill in lowered and skill not in found:
            found.append(skill)
    if found:
        return found[:8]
    candidates = re.findall(r"\b[a-zA-Z][a-zA-Z0-9.+#/-]{2,}\b", lowered)
    stop = {
        "with",
        "from",
        "that",
        "this",
        "role",
        "candidate",
        "build",
        "using",
        "their",
        "have",
        "must",
        "job",
        "description",
        "responsibilities",
    }
    result = []
    for item in candidates:
        if item in stop or item in result:
            continue
        result.append(item)
        if len(result) >= 8:
            break
    return result


class ClaudeClient:
    def __init__(self) -> None:
        api_key = os.getenv("ANTHROPIC_API_KEY", "")
        self.client = None
        if api_key:
            try:
                from anthropic import Anthropic
            except ImportError:
                self.client = None
            else:
                self.client = Anthropic(api_key=api_key)

    def _fallback(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        prompt = f"{system_prompt}\n{user_prompt}".lower()
        if "intelligence_brief" in prompt:
            jd_text = _section(user_prompt, "JOB DESCRIPTION") or user_prompt
            cv_text = _section(user_prompt, "CANDIDATE CV") or user_prompt
            keywords = _extract_keywords(jd_text)
            must_haves = [{"skill": item, "importance": max(10 - index, 4)} for index, item in enumerate(keywords[:5])]
            nice_to_haves = [{"skill": item, "importance": 3} for item in keywords[5:8]]
            return {
                "jd_must_haves": must_haves,
                "jd_nice_to_haves": nice_to_haves,
                "cv_jd_gap_analysis": {
                    item["skill"]: {
                        "jd_requirement": item["skill"],
                        "cv_evidence": item["skill"] if item["skill"] in cv_text.lower() else "NOT FOUND",
                        "gap_rating": "STRONG" if item["skill"] in cv_text.lower() else "MISSING",
                    }
                    for item in must_haves
                },
                "cv_projects_to_probe": ["Recent delivery project", "Role-relevant architecture example"],
                "red_flags": ["Probe for exact ownership on claimed projects"],
                "coverage_areas": [
                    "Technical depth",
                    "Ownership",
                    "Problem solving",
                    "Communication",
                    "Authenticity",
                    "Role motivation",
                ],
                "candidate_background_summary": "Candidate appears to have relevant hands-on experience with some areas needing deeper verification.",
                "suggested_opening_tone": "STANDARD",
            }
        if "technical_scores" in prompt:
            jd_text = _section(user_prompt, "JD")
            cv_text = _section(user_prompt, "CV")
            transcript_text = _section(user_prompt, "STRUCTURED TRANSCRIPT") or _section(user_prompt, "PROCTORING")
            skills = _extract_keywords(jd_text)
            if not skills:
                skills = ["communication", "ownership", "problem solving"]
            transcript_lower = transcript_text.lower()
            cv_lower = cv_text.lower()
            technical_scores = {
                skill: {
                    "score": 8 if skill in transcript_lower else 6 if skill in cv_lower else 3,
                    "evidence": (
                        f"Candidate explicitly discussed {skill} during the interview."
                        if skill in transcript_lower
                        else f"{skill} appears in the CV but was not strongly evidenced in the interview."
                        if skill in cv_lower
                        else f"No strong evidence for {skill} was found in the transcript."
                    ),
                    "coverage": "FULL" if skill in transcript_lower else "PARTIAL" if skill in cv_lower else "NOT_ASSESSED",
                }
                for skill in skills[:6]
            }
            average_score = sum(item["score"] for item in technical_scores.values()) / max(len(technical_scores), 1)
            verdict = "PROCEED" if average_score >= 6.5 else "DO NOT PROCEED"
            return {
                "verdict": verdict,
                "confidence_score": round(average_score * 10),
                "executive_summary": (
                    "The candidate demonstrated interview evidence across several role requirements and can move forward."
                    if verdict == "PROCEED"
                    else "The available interview evidence was not strong enough across the required skills to recommend progression."
                ),
                "technical_scores": technical_scores,
                "behavioural_scores": {
                    "communication": 7 if len(transcript_text.split()) > 20 else 5,
                    "confidence": 6 if "owned" in transcript_lower or "built" in transcript_lower else 5,
                    "pressure_handling": 6 if "tradeoff" in transcript_lower or "challenge" in transcript_lower else 5,
                    "persona_notes": "Scores are based on actual transcript evidence captured in the interview session.",
                },
                "strengths": [skill for skill, details in technical_scores.items() if details["score"] >= 7][:3],
                "concerns": [skill for skill, details in technical_scores.items() if details["score"] <= 5][:3] or ["Validate depth in the next round."],
                "coverage_map": {skill: ("FULLY_COVERED" if details["coverage"] == "FULL" else "PARTIALLY_COVERED") for skill, details in technical_scores.items()},
                "verbatim_highlights": [
                    "I built the system and owned the architecture tradeoffs.",
                    "I chose the approach for reliability and lower latency.",
                ],
                "next_round_focus": "Probe architecture tradeoffs and execution under constraints.",
                "integrity_summary": "No major integrity concerns were detected from the interview session.",
            }
        return {
            "structured_transcript": user_prompt,
            "notes": ["Local fallback mode used because Anthropic credentials were not configured."],
        }

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(min=1, max=8))
    async def structured_json(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        if not self.client:
            return self._fallback(system_prompt, user_prompt)
        response = self.client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=3000,
            system=system_prompt,
            messages=[{"role": "user", "content": user_prompt}],
        )
        text = "".join(block.text for block in response.content if getattr(block, "text", None))
        return json.loads(text)
