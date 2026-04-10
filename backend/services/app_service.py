from __future__ import annotations

from dataclasses import asdict
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re
from secrets import token_urlsafe
from typing import Any

from backend.integrations.cosmos_db import CosmosRepository
from backend.pipeline.graph import ScreeningGraph
from backend.pipeline.state import CandidateObject, JobRecord, new_candidate_id, new_job_id
from backend.utils.cv_parser import CVParser
from backend.utils.jd_parser import JDParser


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class AppService:
    def __init__(self, repository: CosmosRepository, graph: ScreeningGraph) -> None:
        self.repository = repository
        self.graph = graph
        self.cv_parser = CVParser()
        self.jd_parser = JDParser()
        self.session_minutes = int(os.getenv("INTERVIEW_DURATION_MINUTES", "15"))

    def extract_candidate_emails(self, text: str = "", file_name: str = "", content: bytes | None = None) -> list[str]:
        source_text = text or ""
        if content and file_name:
            uploads_dir = Path("backend/uploads")
            uploads_dir.mkdir(parents=True, exist_ok=True)
            temp_path = uploads_dir / f"email_source_{file_name}"
            temp_path.write_bytes(content)
            source_text = self.jd_parser.extract_text(str(temp_path))
        emails = re.findall(r"[\w.+-]+@[\w-]+\.[\w.-]+", source_text)
        deduped = []
        for email in emails:
            lowered = email.lower()
            if lowered not in deduped:
                deduped.append(lowered)
        return deduped

    def _note_from_answer(self, answer: str) -> dict[str, Any]:
        lowered = answer.lower()
        return {
            "summary": answer[:180],
            "ownership_signal": any(term in lowered for term in ["i built", "i owned", "i led", "i implemented", "i designed"]),
            "metric_signal": any(char.isdigit() for char in answer),
            "tradeoff_signal": any(term in lowered for term in ["tradeoff", "latency", "reliability", "constraint", "deadline", "stakeholder"]),
        }

    def _brief_topics(self, candidate: dict[str, Any]) -> list[str]:
        brief = candidate.get("intelligence_brief") or {}
        topics = []
        for item in brief.get("jd_must_haves", []):
            if isinstance(item, dict):
                skill = item.get("skill")
            else:
                skill = item
            if skill and skill not in topics:
                topics.append(skill)
        for area in brief.get("coverage_areas", []):
            if area and area not in topics:
                topics.append(area)
        return topics[:6] or ["project ownership", "technical decisions", "communication"]

    def _opening_question(self, candidate: dict[str, Any], topics: list[str]) -> str:
        primary = topics[0] if topics else "this role"
        company_name = candidate.get("company_name") or "the company"
        role_title = candidate.get("job_title") or "this role"
        return (
            f"Hi {candidate['name']}, thanks for applying to {company_name}. "
            f"I am your AI interviewer for the {role_title} assessment, and we will spend the next few minutes on a structured conversation. "
            f"Let's start with the most relevant project from your background for this role, especially around {primary}."
        )

    def _followup_for(self, topic: str, answer: str, note: dict[str, Any], followup_count: int = 0) -> str:
        ownership_prompts = [
            f"Stay on {topic}. What did you personally own, and what exact decisions did you make yourself?",
            f"Let's make that concrete for {topic}. Which part was directly your responsibility, and what choices did you make hands-on?",
        ]
        tradeoff_prompts = [
            f"On {topic}, what tradeoffs did you face around speed, reliability, or stakeholder expectations?",
            f"When working on {topic}, what constraints or tradeoffs shaped your final approach?",
        ]
        metric_prompts = [
            f"What measurable outcome came from your work on {topic}?",
            f"How did you know your work on {topic} was successful? Share a metric, result, or concrete impact.",
        ]
        detail_prompts = [
            f"Give me one implementation detail from {topic} that is not obvious from your CV.",
            f"Tell me one technical detail from {topic} that shows real depth beyond the headline description.",
        ]
        prompt_index = min(followup_count, 1)
        if not note["ownership_signal"]:
            return ownership_prompts[prompt_index]
        if not note["tradeoff_signal"]:
            return tradeoff_prompts[prompt_index]
        if not note["metric_signal"]:
            return metric_prompts[prompt_index]
        return detail_prompts[prompt_index]

    def _next_topic_question(self, topic: str) -> str:
        lowered = topic.lower()
        if "communication" in lowered or "stakeholder" in lowered:
            return "Tell me about a time you had to explain a technical decision to a non-technical stakeholder."
        if "ownership" in lowered:
            return "Describe a situation where you took end-to-end ownership without waiting for direction."
        if "problem" in lowered:
            return "Tell me about a difficult problem you solved under pressure and how you approached it."
        return f"Tell me about a real project where {topic} was important. What did you do, and how well did it work?"

    def _closing_question(self) -> str:
        return (
            "We are nearing the end of the interview. What is one thing from your experience "
            "that makes you confident you can perform well in this role from day one?"
        )

    async def bootstrap_demo_users(self) -> None:
        existing = await self.repository.get_user("hr-demo")
        if not existing:
            await self.repository.upsert_user(
                "hr-demo",
                {
                    "user_id": "hr-demo",
                    "role": "hr",
                    "name": "Chiacon HR",
                    "email": "hr@chiacon.local",
                    "password": "hr123",
                },
            )
        demo_job = await self.repository.get_job("demo-job")
        if not demo_job:
            await self.repository.upsert_job(
                JobRecord(
                    job_id="demo-job",
                    title="Demo AI Engineer Role",
                    jd_text="Demo job for candidate login. Focus on AI systems, APIs, communication, and delivery ownership.",
                    source_file_path="demo",
                    company_name="Chiacon Consulting",
                )
            )
        demo_candidate = await self.repository.get_candidate("candidate-demo")
        if not demo_candidate:
            await self.repository.upsert_candidate(
                CandidateObject(
                    candidate_id="candidate-demo",
                    job_id="demo-job",
                    name="Demo Candidate",
                    email="candidate@chiacon.local",
                    phone="+91 9000000000",
                    cv_text="Demo candidate with experience in APIs, AI systems, communication, and project ownership.",
                    jd_text="Demo job for candidate login. Focus on AI systems, APIs, communication, and delivery ownership.",
                    cv_file_path="demo",
                    status="SCHEDULED",
                    meeting_url="/candidate/interview/demo-token",
                    interview_token="demo-token",
                    interview_deadline_iso=(utc_now() + timedelta(hours=48)).isoformat(),
                    portal_password="candidate123",
                )
            )
        existing_candidate = await self.repository.get_user("candidate-demo")
        if not existing_candidate:
            await self.repository.upsert_user(
                "candidate-demo",
                {
                    "user_id": "candidate-demo",
                    "role": "candidate",
                    "name": "Demo Candidate",
                    "email": "candidate@chiacon.local",
                    "password": "candidate123",
                    "candidate_id": "candidate-demo",
                },
            )
        candidate_alias = await self.repository.get_user("candidate-demo-alias")
        if not candidate_alias:
            await self.repository.upsert_user(
                "candidate-demo-alias",
                {
                    "user_id": "candidate-demo-alias",
                    "role": "candidate",
                    "name": "Demo Candidate",
                    "email": "canditate@chiacon.local",
                    "password": "candidate123",
                    "candidate_id": "candidate-demo",
                },
            )
    async def authenticate(self, email: str, password: str, role: str) -> dict[str, Any] | None:
        await self.bootstrap_demo_users()
        user = await self.repository.get_user_by_email(email, role)
        if user and user.get("password") == password:
            if role == "candidate":
                candidate_id = user.get("candidate_id")
                if not candidate_id:
                    return None
                candidate = await self.repository.get_candidate(candidate_id)
                if not candidate:
                    return None
            return user
        return None

    async def create_job_from_upload(self, file_name: str, content: bytes) -> JobRecord:
        uploads_dir = Path("backend/uploads")
        uploads_dir.mkdir(parents=True, exist_ok=True)
        job_path = uploads_dir / file_name
        job_path.write_bytes(content)
        job = JobRecord(
            job_id=new_job_id(),
            title=job_path.stem,
            jd_text=self.jd_parser.extract_text(str(job_path)),
            source_file_path=str(job_path),
            company_name="Chiacon Consulting",
        )
        await self.repository.upsert_job(job)
        return job

    async def create_job_from_text(self, title: str, jd_text: str, company_name: str = "") -> JobRecord:
        uploads_dir = Path("backend/uploads")
        uploads_dir.mkdir(parents=True, exist_ok=True)
        safe_title = (title or "job_description").replace(" ", "_")
        job_path = uploads_dir / f"{safe_title}.txt"
        job_path.write_text(jd_text, encoding="utf-8")
        job = JobRecord(
            job_id=new_job_id(),
            title=title or "Job Description",
            jd_text=jd_text,
            source_file_path=str(job_path),
            company_name=company_name or "Chiacon Consulting",
        )
        await self.repository.upsert_job(job)
        return job

    async def create_candidate_from_upload(
        self,
        job: JobRecord,
        file_name: str,
        content: bytes,
        override_email: str = "",
    ) -> CandidateObject:
        uploads_dir = Path("backend/uploads")
        uploads_dir.mkdir(parents=True, exist_ok=True)
        path = uploads_dir / file_name
        path.write_bytes(content)
        text = self.cv_parser.extract_text(str(path))
        email, phone = self.cv_parser.extract_contact_fields(text)
        password = "candidate123"
        token = token_urlsafe(16)
        candidate = CandidateObject(
            candidate_id=new_candidate_id(),
            job_id=job.job_id,
            name=path.stem,
            email=override_email or email or f"{path.stem.lower()}@candidate.local",
            phone=phone,
            cv_text=text,
            jd_text=job.jd_text,
            cv_file_path=str(path),
            status="INGESTED",
            interview_token=token,
            interview_deadline_iso=(utc_now() + timedelta(hours=48)).isoformat(),
            portal_password=password,
        )
        await self.repository.upsert_candidate(candidate)
        await self.repository.upsert_user(
            candidate.candidate_id,
            {
                "user_id": candidate.candidate_id,
                "role": "candidate",
                "name": candidate.name,
                "email": candidate.email,
                "password": password,
                "candidate_id": candidate.candidate_id,
            },
        )
        await self.graph.prepare_candidate(candidate, job)
        await self.repository.upsert_candidate(candidate)
        job.candidates.append(candidate.candidate_id)
        await self.repository.upsert_job(job)
        return candidate

    async def create_interview_session(self, candidate_id: str) -> dict[str, Any]:
        candidate = await self.repository.get_candidate(candidate_id)
        if not candidate:
            raise ValueError("Candidate not found")
        job = await self.repository.get_job(candidate["job_id"])
        topics = self._brief_topics(candidate)
        session_id = token_urlsafe(12)
        session = {
            "session_id": session_id,
            "candidate_id": candidate_id,
            "job_id": candidate["job_id"],
            "job_title": (job or {}).get("title", "Role Assessment"),
            "company_name": (job or {}).get("company_name", "Chiacon Consulting"),
            "candidate_name": candidate["name"],
            "status": "ACTIVE",
            "turns": [],
            "notes": [],
            "agenda": topics,
            "current_topic": topics[0] if topics else "general fit",
            "current_question": self._opening_question(
                {
                    **candidate,
                    "company_name": (job or {}).get("company_name", "Chiacon Consulting"),
                    "job_title": (job or {}).get("title", "Role Assessment"),
                },
                topics,
            ),
            "current_question_type": "opening",
            "started_at": utc_now().isoformat(),
            "deadline_at": (utc_now() + timedelta(minutes=self.session_minutes)).isoformat(),
            "duration_minutes": self.session_minutes,
            "question_index": 0,
            "followup_count": 0,
            "closing_asked": False,
        }
        await self.repository.upsert_session(session_id, session)
        return session

    async def record_interview_turn(self, session_id: str, answer: str) -> dict[str, Any]:
        session = await self.repository.get_session(session_id)
        candidate = await self.repository.get_candidate(session["candidate_id"])
        if not session or not candidate:
            raise ValueError("Session not found")
        turn = {
            "question": session["current_question"],
            "answer": answer,
            "asked_at": utc_now().isoformat(),
        }
        note = self._note_from_answer(answer)
        session["turns"].append(turn)
        session["notes"].append(note)
        session["question_index"] += 1
        weak_answer = sum([note["ownership_signal"], note["metric_signal"], note["tradeoff_signal"]]) <= 1
        current_topic = session.get("current_topic", "general fit")
        agenda = session.get("agenda", [])
        current_question_type = session.get("current_question_type", "topic")
        if current_question_type == "closing":
            session["followup_count"] = 0
            session["current_question_type"] = "complete"
            session["current_question"] = (
                "Thank you. That concludes the interview. Please click End Interview so I can finalize my assessment for HR."
            )
        elif weak_answer and session.get("followup_count", 0) < 2:
            session["followup_count"] = session.get("followup_count", 0) + 1
            session["current_question_type"] = "followup"
            session["current_question"] = self._followup_for(
                current_topic,
                answer,
                note,
                session["followup_count"] - 1,
            )
        else:
            session["followup_count"] = 0
            next_index = min(session["question_index"], len(agenda) - 1)
            session["current_topic"] = agenda[next_index] if agenda else "closing"
            if next_index >= len(agenda) - 1:
                session["current_question_type"] = "closing"
                session["closing_asked"] = True
                session["current_question"] = self._closing_question()
            else:
                session["current_question_type"] = "topic"
                session["current_question"] = self._next_topic_question(session["current_topic"])
        await self.repository.upsert_session(session_id, session)
        return session

    async def complete_interview(self, session_id: str) -> dict[str, Any]:
        session = await self.repository.get_session(session_id)
        if not session:
            raise ValueError("Session not found")
        candidate_data = await self.repository.get_candidate(session["candidate_id"])
        job_data = await self.repository.get_job(session["job_id"])
        if not candidate_data or not job_data:
            raise ValueError("Candidate or job not found")
        candidate = CandidateObject(**candidate_data)
        job = JobRecord(**job_data)
        transcript = []
        for turn in session["turns"]:
            transcript.append({"role": "ai", "text": turn["question"], "timestamp": turn["asked_at"]})
            transcript.append({"role": "candidate", "text": turn["answer"], "timestamp": utc_now().isoformat()})
        candidate.interview_transcript = transcript
        candidate.interview_notes = session["notes"]
        candidate.status = "INTERVIEWED"
        await self.repository.upsert_candidate(candidate)
        await self.graph.finalize_candidate(candidate, job)
        candidate = CandidateObject(**(await self.repository.get_candidate(candidate.candidate_id)))
        candidates = [CandidateObject(**item) for item in await self.repository.list_candidates_for_job(job.job_id)]
        ranked = await self.graph.aggregate_job(job, candidates)
        session["status"] = "COMPLETED"
        session["completed_at"] = utc_now().isoformat()
        await self.repository.upsert_session(session_id, session)
        return {
            "candidate": asdict(candidate),
            "ranked": ranked,
        }

    async def hr_dashboard(self) -> dict[str, Any]:
        await self.bootstrap_demo_users()
        jobs = await self.repository.list_jobs()
        candidates = await self.repository.list_candidates()
        sessions = await self.repository.list_sessions()
        outbox = await self.repository.list_outbox()
        outbox_dir = Path("data/outbox")
        if outbox_dir.exists():
            outbox.extend(
                {
                    "subject": path.stem.replace("_", " "),
                    "path": str(path),
                }
                for path in outbox_dir.glob("*.html")
            )
            outbox.extend(
                json.loads(path.read_text(encoding="utf-8"))
                for path in outbox_dir.glob("*.json")
            )
        return {"jobs": jobs, "candidates": candidates, "sessions": sessions, "outbox": outbox}

    async def seed_demo_batch(self) -> dict[str, Any]:
        job = await self.create_job_from_text(
            "Senior AI Engineer",
            (
                "Senior AI Engineer role focused on voice AI, python, node, APIs, "
                "communication, ownership, and real-world delivery."
            ),
            "Chiacon Consulting",
        )
        candidate = await self.create_candidate_from_upload(
            job,
            "demo_candidate.txt",
            (
                "Demo Candidate\ncandidate@chiacon.local\n+91 9000000000\n"
                "8 years experience building voice AI systems with python and node. "
                "Owned backend delivery, communication with stakeholders, and production APIs."
            ).encode("utf-8"),
        )
        return {"job_id": job.job_id, "candidate_id": candidate.candidate_id, "candidate_email": candidate.email}

    async def candidate_dashboard(self, candidate_id: str) -> dict[str, Any]:
        candidate = await self.repository.get_candidate(candidate_id)
        sessions = await self.repository.list_sessions_for_candidate(candidate_id)
        return {"candidate": candidate, "sessions": sessions}
