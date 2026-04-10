from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class CandidateObject:
    candidate_id: str
    job_id: str
    name: str
    email: str
    phone: str
    cv_text: str
    jd_text: str
    cv_file_path: str
    status: str
    intelligence_brief: dict[str, Any] = field(default_factory=dict)
    interview_transcript: list[dict[str, Any]] = field(default_factory=list)
    interview_notes: list[dict[str, Any]] = field(default_factory=list)
    proctoring_log: list[dict[str, Any]] = field(default_factory=list)
    scorecard: dict[str, Any] = field(default_factory=dict)
    report_pdf_path: str = ""
    cost_tokens: dict[str, Any] = field(default_factory=dict)
    created_at: datetime = field(default_factory=utc_now)
    updated_at: datetime = field(default_factory=utc_now)
    meeting_url: str = ""
    interview_slot_iso: str = ""
    interview_token: str = ""
    interview_deadline_iso: str = ""
    portal_password: str = ""


@dataclass
class JobRecord:
    job_id: str
    title: str
    jd_text: str
    source_file_path: str
    company_name: str = "Chiacon Consulting"
    candidates: list[str] = field(default_factory=list)
    batch_total_cost_usd: float = 0.0
    created_at: datetime = field(default_factory=utc_now)
    updated_at: datetime = field(default_factory=utc_now)


@dataclass
class PipelineState:
    candidate: CandidateObject
    job: JobRecord
    meta: dict[str, Any] = field(default_factory=dict)


def new_candidate_id() -> str:
    return str(uuid4())


def new_job_id() -> str:
    return str(uuid4())
