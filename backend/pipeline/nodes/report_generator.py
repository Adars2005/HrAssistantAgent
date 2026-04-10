from __future__ import annotations

from pathlib import Path

from backend.utils.pdf_generator import PDFGenerator


class ReportGeneratorNode:
    def __init__(self, pdf_generator: PDFGenerator, output_dir: str = "backend/generated_reports") -> None:
        self.pdf_generator = pdf_generator
        self.output_dir = Path(output_dir)

    async def run(self, candidate) -> str:
        report = {
            "title": f"{candidate.name} Assessment Report",
            "verdict": candidate.scorecard["verdict"],
            "confidence_score": candidate.scorecard["confidence_score"],
            "executive_summary": candidate.scorecard.get("executive_summary", "AI-generated screening report."),
            "scorecard": candidate.scorecard,
        }
        output_path = self.output_dir / f"{candidate.candidate_id}.pdf"
        candidate.report_pdf_path = self.pdf_generator.build(str(output_path), report)
        candidate.status = "REPORTED"
        return candidate.report_pdf_path
