from __future__ import annotations


class AzureBotClient:
    async def join_meeting(self, meeting_url: str) -> dict:
        return {"meeting_url": meeting_url, "bot_joined": True}
