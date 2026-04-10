from __future__ import annotations

import os
from datetime import datetime, timedelta
from typing import Any


class GraphAPIClient:
    async def create_online_meeting(self, subject: str, start_at: datetime, duration_minutes: int) -> dict[str, Any]:
        end_at = start_at + timedelta(minutes=duration_minutes)
        if not os.getenv("MS_GRAPH_CLIENT_ID"):
            local_slug = subject.replace(" ", "-").replace("|", "").lower()
            return {
                "subject": subject,
                "join_url": f"/candidate/interview/{local_slug}",
                "start_at": start_at.isoformat(),
                "end_at": end_at.isoformat(),
            }
        return {
            "subject": subject,
            "join_url": f"https://teams.microsoft.com/l/meetup-join/{subject.replace(' ', '-')}",
            "start_at": start_at.isoformat(),
            "end_at": end_at.isoformat(),
        }
