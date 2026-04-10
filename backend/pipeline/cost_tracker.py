from __future__ import annotations

from typing import Any


class CostTracker:
    def __init__(self) -> None:
        self.price_table = {
            "gpt-4o-realtime-preview": {"input": 0.00002, "output": 0.00008},
            "claude-sonnet-4-20250514": {"input": 0.000003, "output": 0.000015},
            "azure-computer-vision": {"call": 0.001},
        }

    def _estimate(self, model: str, input_tokens: int = 0, output_tokens: int = 0, calls: int = 0) -> float:
        table = self.price_table.get(model, {})
        if "call" in table:
            return round(calls * table["call"], 6)
        return round(input_tokens * table.get("input", 0) + output_tokens * table.get("output", 0), 6)

    def log(
        self,
        candidate: Any,
        node_name: str,
        model: str,
        input_tokens: int = 0,
        output_tokens: int = 0,
        calls: int = 0,
    ) -> None:
        candidate.cost_tokens[node_name] = {
            "model": model,
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "calls": calls,
            "estimated_cost_usd": self._estimate(model, input_tokens, output_tokens, calls),
        }

    def total_candidate_cost(self, candidate: Any) -> float:
        return round(sum(item.get("estimated_cost_usd", 0) for item in candidate.cost_tokens.values()), 6)
