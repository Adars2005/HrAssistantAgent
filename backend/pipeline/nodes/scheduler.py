from __future__ import annotations

from datetime import datetime, timezone

from backend.integrations.email_service import EmailService
from backend.integrations.graph_api import GraphAPIClient


class SchedulerNode:
    def __init__(self, graph_client: GraphAPIClient, email_service: EmailService, timezone_name: str = "Asia/Kolkata") -> None:
        self.graph_client = graph_client
        self.email_service = email_service
        self.timezone_name = timezone_name

    async def create_teams_meeting(self, candidate, slot: datetime) -> str:
        result = await self.graph_client.create_online_meeting(
            subject=f"{candidate.name} | Screening Interview",
            start_at=slot,
            duration_minutes=15,
        )
        if result["join_url"].startswith("/"):
            return f"/candidate/interview/{candidate.interview_token}"
        return result["join_url"]

    async def send_candidate_invite(self, candidate, meeting_url: str, slot: datetime):
        local_time = slot.astimezone(timezone.utc)
        html = f"""
        <html><body style="font-family:Arial,sans-serif;background:#f7f9fc;padding:24px;">
        <div style="max-width:640px;margin:auto;background:white;border:1px solid #dce3ee;border-radius:16px;padding:24px;">
        <p style="font-size:16px;color:#132238;">Hi {candidate.name},</p>
        <p style="font-size:16px;color:#132238;">Below is your interview link.</p>
        <p><a href="{meeting_url}" style="background:#153b6d;color:white;padding:12px 18px;border-radius:8px;text-decoration:none;display:inline-block;">Open Interview</a></p>
        <p style="font-size:15px;color:#4d617a;">Please complete it within 48 hours.</p>
        <p style="font-size:14px;color:#6b7b8f;">Scheduled slot reference: {local_time.strftime('%d %b %Y %I:%M %p UTC')}</p>
        </div></body></html>
        """
        await self.email_service.send_html(candidate.email, "Your interview link", html)

    async def run(self, candidate, slot: datetime) -> None:
        meeting_url = await self.create_teams_meeting(candidate, slot)
        await self.send_candidate_invite(candidate, meeting_url, slot)
        candidate.meeting_url = meeting_url
        candidate.interview_slot_iso = slot.isoformat()
        candidate.status = "SCHEDULED"
