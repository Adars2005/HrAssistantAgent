from __future__ import annotations

from pathlib import Path

from PyPDF2 import PdfReader
from docx import Document


class JDParser:
    def extract_text(self, file_path: str) -> str:
        path = Path(file_path)
        suffix = path.suffix.lower()
        if suffix == ".pdf":
            return "\n".join((page.extract_text() or "") for page in PdfReader(str(path)).pages).strip()
        if suffix in {".docx", ".doc"}:
            return "\n".join(paragraph.text for paragraph in Document(str(path)).paragraphs).strip()
        return path.read_text(encoding="utf-8", errors="ignore")
