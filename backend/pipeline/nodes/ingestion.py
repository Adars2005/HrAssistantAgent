from __future__ import annotations

import asyncio
from pathlib import Path

from backend.integrations.cosmos_db import CosmosRepository
from backend.pipeline.state import CandidateObject, JobRecord, new_candidate_id, new_job_id
from backend.utils.cv_parser import CVParser
from backend.utils.jd_parser import JDParser


class IngestionNode:
    """
    Watches shared folder. On new file drop:
    - Detects if file is JD or CV (by filename pattern + first-page content scan)
    - If JD: parses and stores as job_record in Cosmos DB
    - If CV(s): creates one CandidateRecord per CV, links to job_record
    - Triggers Context Builder for each new candidate
    - Emits structured CandidateObject into LangGraph state
    """

    def __init__(self, repository: CosmosRepository, watch_dir: str = "shared") -> None:
        self.repository = repository
        self.watch_dir = Path(watch_dir)
        self.watch_dir.mkdir(parents=True, exist_ok=True)
        self.cv_parser = CVParser()
        self.jd_parser = JDParser()
        self.known_files: set[str] = set()

    def _is_jd(self, path: Path, text: str) -> bool:
        name = path.name.lower()
        body = text.lower()[:1200]
        return "jd" in name or "job description" in body or "responsibilities" in body

    async def classify_new_files(self) -> tuple[JobRecord | None, list[CandidateObject]]:
        new_paths = [path for path in self.watch_dir.iterdir() if path.is_file() and str(path) not in self.known_files]
        if not new_paths:
            return None, []

        job_record: JobRecord | None = None
        candidates: list[CandidateObject] = []
        for path in new_paths:
            raw_text = self.jd_parser.extract_text(str(path))
            self.known_files.add(str(path))
            if self._is_jd(path, raw_text):
                job_record = JobRecord(
                    job_id=new_job_id(),
                    title=path.stem,
                    jd_text=raw_text,
                    source_file_path=str(path),
                )
                await self.repository.upsert_job(job_record)
                continue

            if job_record is None:
                raise RuntimeError("A JD file must be ingested before CV files.")
            cv_text = self.cv_parser.extract_text(str(path))
            email, phone = self.cv_parser.extract_contact_fields(cv_text)
            candidate = CandidateObject(
                candidate_id=new_candidate_id(),
                job_id=job_record.job_id,
                name=path.stem,
                email=email,
                phone=phone,
                cv_text=cv_text,
                jd_text=job_record.jd_text,
                cv_file_path=str(path),
                status="INGESTED",
            )
            await self.repository.upsert_candidate(candidate)
            candidates.append(candidate)
            job_record.candidates.append(candidate.candidate_id)

        if job_record:
            await self.repository.upsert_job(job_record)
        return job_record, candidates

    async def poll_forever(self, interval_seconds: int = 30) -> None:
        while True:
            await self.classify_new_files()
            await asyncio.sleep(interval_seconds)
