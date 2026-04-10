from __future__ import annotations

from typing import Any

from backend.integrations.azure_vision import AzureVisionClient


class ProctoringModule:
    def __init__(self, vision_client: AzureVisionClient) -> None:
        self.vision_client = vision_client

    async def summarize_answer_window(self, question_index: int, answer_duration_seconds: int) -> dict[str, Any]:
        return {
            "question_index": question_index,
            "question_timestamp": "",
            "answer_duration_seconds": answer_duration_seconds,
            "gaze_summary": {"forward_pct": 100, "off_screen_pct": 0, "dominant_direction": "FORWARD"},
            "head_pose_avg": {"pitch": 0.0, "yaw": 0.0, "roll": 0.0},
            "presence_pct": 100,
            "pause_events": [],
            "integrity_flag": "CLEAN",
        }
