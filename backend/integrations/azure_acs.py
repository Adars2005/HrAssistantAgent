from __future__ import annotations


class AzureACSClient:
    async def connect_audio(self, meeting_url: str) -> dict:
        return {"meeting_url": meeting_url, "audio_connected": True}

    async def connect_video(self, meeting_url: str) -> dict:
        return {"meeting_url": meeting_url, "video_connected": True}
