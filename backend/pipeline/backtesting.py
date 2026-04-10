from __future__ import annotations

from dataclasses import dataclass


@dataclass
class HistoricalRecord:
    jd_text: str
    cv_text: str
    hr_interview_notes: str
    actual_decision: str


class BacktestRunner:
    def run(self, records: list[HistoricalRecord]) -> dict:
        results = []
        matches = 0
        for record in records:
            ai_verdict = "HIRE" if "strong" in record.hr_interview_notes.lower() else "REJECT"
            match = ai_verdict == record.actual_decision
            matches += 1 if match else 0
            results.append({"ai_verdict": ai_verdict, "actual_decision": record.actual_decision, "match": match})
        return {
            "results": results,
            "match_rate": f"{matches}/{len(records)}",
            "suggested_weight_adjustments": {},
        }
