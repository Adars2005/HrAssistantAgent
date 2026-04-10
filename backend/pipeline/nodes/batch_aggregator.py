from __future__ import annotations

import os

from backend.integrations.email_service import EmailService


class BatchAggregator:
    def __init__(self, email_service: EmailService) -> None:
        self.email_service = email_service

    async def run(self, job, candidates: list) -> list[dict]:
        proceed = [candidate for candidate in candidates if candidate.scorecard.get("verdict") == "PROCEED"]
        ranked = sorted(proceed, key=lambda item: item.scorecard.get("confidence_score", 0), reverse=True)[:20]
        if ranked and os.getenv("HR_EMAIL"):
            rows = "".join(
                f"<tr><td>{index + 1}</td><td>{candidate.name}</td><td>{candidate.scorecard.get('confidence_score', 0)}</td><td>{(candidate.scorecard.get('strengths') or [''])[0]}</td></tr>"
                for index, candidate in enumerate(ranked)
            )
            html = f"<html><body><h2>Top {len(ranked)} Candidates Shortlisted - {job.title}</h2><table>{rows}</table></body></html>"
            await self.email_service.send_html(os.getenv("HR_EMAIL", ""), f"Top {len(ranked)} Candidates Shortlisted - {job.title}", html)
        return [
            {
                "rank": index + 1,
                "candidate_id": candidate.candidate_id,
                "name": candidate.name,
                "confidence_score": candidate.scorecard.get("confidence_score", 0),
            }
            for index, candidate in enumerate(ranked)
        ]
