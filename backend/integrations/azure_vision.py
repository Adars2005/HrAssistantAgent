from __future__ import annotations

import os
from typing import Any


class AzureVisionClient:
    async def analyze_frame(self, frame_bytes: bytes) -> dict[str, Any]:
        if not os.getenv("AZURE_COMPUTER_VISION_ENDPOINT"):
            raise RuntimeError("Azure Computer Vision credentials are required.")
        return {
            "gaze_direction": "FORWARD",
            "head_pose": {"pitch": 0.0, "yaw": 0.0, "roll": 0.0},
            "presence": "PRESENT",
        }
