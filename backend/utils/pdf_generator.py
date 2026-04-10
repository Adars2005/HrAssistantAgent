from __future__ import annotations

from pathlib import Path
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


class PDFGenerator:
    def build(self, output_path: str, report: dict[str, Any]) -> str:
        path = Path(output_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        doc = SimpleDocTemplate(str(path), pagesize=A4)
        styles = getSampleStyleSheet()
        heading = ParagraphStyle("HeadingBlue", parent=styles["Heading2"], textColor=colors.HexColor("#143B6B"))
        story = [
            Paragraph(report["title"], styles["Title"]),
            Spacer(1, 12),
            Paragraph("1. Verdict", heading),
            Paragraph(f'{report["verdict"]} | Confidence {report["confidence_score"]}%', styles["BodyText"]),
            Paragraph("2. Executive Summary", heading),
            Paragraph(report["executive_summary"], styles["BodyText"]),
        ]

        data = [["Requirement", "Score", "Evidence", "Coverage"]]
        for skill, details in report["scorecard"]["technical_scores"].items():
            data.append([skill, str(details["score"]), details["evidence"], details["coverage"]])
        table = Table(data, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#143B6B")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
        ]))
        story.extend([
            Paragraph("3. Technical Skills Breakdown", heading),
            table,
            Paragraph("4. Behavioural Observations", heading),
            Paragraph(str(report["scorecard"]["behavioural_scores"]), styles["BodyText"]),
            Paragraph("5. Strengths and Areas of Concern", heading),
            Paragraph("Strengths: " + ", ".join(report["scorecard"]["strengths"]), styles["BodyText"]),
            Paragraph("Concerns: " + ", ".join(report["scorecard"]["concerns"]), styles["BodyText"]),
            Paragraph("6. Interview Coverage Map", heading),
            Paragraph(str(report["scorecard"]["coverage_map"]), styles["BodyText"]),
            Paragraph("7. Verbatim Highlights", heading),
            Paragraph("<br/>".join(report["scorecard"]["verbatim_highlights"]), styles["BodyText"]),
            Paragraph("8. Recommended Focus for Next Round", heading),
            Paragraph(report["scorecard"].get("next_round_focus") or "N/A", styles["BodyText"]),
            Paragraph("9. Integrity Verification", heading),
            Paragraph(report["scorecard"]["integrity_summary"], styles["BodyText"]),
        ])
        doc.build(story)
        return str(path)
