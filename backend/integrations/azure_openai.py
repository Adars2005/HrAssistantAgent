from __future__ import annotations

import os
import re

class AzureRealtimeClient:
    def __init__(self) -> None:
        endpoint = os.getenv("AZURE_OPENAI_ENDPOINT")
        key = os.getenv("AZURE_OPENAI_API_KEY")
        self.deployment = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o-realtime-preview")
        self.client = None
        if endpoint and key:
            try:
                from openai import AsyncAzureOpenAI
            except ImportError:
                self.client = None
            else:
                self.client = AsyncAzureOpenAI(
                    azure_endpoint=endpoint,
                    api_key=key,
                    api_version="2024-10-01-preview",
                )

    def _fallback(self, system_prompt: str, transcript: list[dict[str, str]]) -> str:
        turn_count = len(transcript)
        prompt = system_prompt.lower()
        match = re.search(r"candidate:\s*([^.]+)", prompt)
        name = match.group(1).strip().title() if match else "there"
        if turn_count <= 1:
            return f"Hello {name}. Thanks for joining. To start, tell me about the most relevant project in your CV for this role."
        if "ownership" in prompt or turn_count == 2:
            return "Walk me through what you personally owned in that project and one important technical decision you made."
        if "authenticity" in prompt or turn_count >= 6:
            return "Give me one implementation detail, one challenge, and one measurable outcome that is not obvious from your CV."
        return "Tell me about a situation where you handled tradeoffs under pressure and how you measured success."

    async def create_text_response(self, system_prompt: str, transcript: list[dict[str, str]]) -> str:
        if not self.client:
            return self._fallback(system_prompt, transcript)
        response = await self.client.chat.completions.create(
            model=self.deployment,
            messages=[{"role": "system", "content": system_prompt}, *transcript],
        )
        return response.choices[0].message.content or ""
