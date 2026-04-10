from __future__ import annotations

import re
from pathlib import Path

from PyPDF2 import PdfReader
from docx import Document


class CVParser:
    def extract_text(self, file_path: str) -> str:
        path = Path(file_path)
        suffix = path.suffix.lower()
        if suffix == ".pdf":
            return "\n".join((page.extract_text() or "") for page in PdfReader(str(path)).pages).strip()
        if suffix in {".docx", ".doc"}:
            return "\n".join(paragraph.text for paragraph in Document(str(path)).paragraphs).strip()
        return path.read_text(encoding="utf-8", errors="ignore")

    def extract_contact_fields(self, text: str) -> tuple[str, str]:
        email_match = re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", text)
        phone_match = re.search(r"(\+?\d[\d\s-]{8,}\d)", text)
        return (email_match.group(0) if email_match else "", phone_match.group(0).strip() if phone_match else "")
