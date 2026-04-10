from __future__ import annotations

import json
from dataclasses import asdict, is_dataclass
from pathlib import Path
from typing import Any


class CosmosRepository:
    """
    Local-dev compatible repository.
    If Azure Cosmos credentials are unavailable, it persists to a JSON file.
    """

    def __init__(self, data_file: str | None = None) -> None:
        root = Path(__file__).resolve().parents[2]
        self.data_file = Path(data_file or root / "data" / "cosmos_local.json")
        self.data_file.parent.mkdir(parents=True, exist_ok=True)
        if not self.data_file.exists():
            self._write(
                {
                    "jobs": {},
                    "candidates": {},
                    "users": {},
                    "sessions": {},
                    "outbox": [],
                }
            )

    def _serialize(self, value: Any) -> Any:
        return asdict(value) if is_dataclass(value) else value

    def _read(self) -> dict[str, Any]:
        if not self.data_file.exists():
            self._write({"jobs": {}, "candidates": {}, "users": {}, "sessions": {}, "outbox": []})
        payload = json.loads(self.data_file.read_text(encoding="utf-8"))
        payload.setdefault("jobs", {})
        payload.setdefault("candidates", {})
        payload.setdefault("users", {})
        payload.setdefault("sessions", {})
        payload.setdefault("outbox", [])
        return payload

    def _write(self, payload: dict[str, Any]) -> None:
        self.data_file.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")

    async def upsert_job(self, job: Any) -> None:
        payload = self._read()
        payload["jobs"][job.job_id] = self._serialize(job)
        self._write(payload)

    async def upsert_candidate(self, candidate: Any) -> None:
        payload = self._read()
        payload["candidates"][candidate.candidate_id] = self._serialize(candidate)
        self._write(payload)

    async def upsert_user(self, user_id: str, user: dict[str, Any]) -> None:
        payload = self._read()
        payload["users"][user_id] = user
        self._write(payload)

    async def upsert_session(self, session_id: str, session: dict[str, Any]) -> None:
        payload = self._read()
        payload["sessions"][session_id] = session
        self._write(payload)

    async def add_outbox_email(self, email: dict[str, Any]) -> None:
        payload = self._read()
        payload["outbox"].append(email)
        self._write(payload)

    async def get_job(self, job_id: str) -> dict[str, Any] | None:
        return self._read()["jobs"].get(job_id)

    async def get_candidate(self, candidate_id: str) -> dict[str, Any] | None:
        return self._read()["candidates"].get(candidate_id)

    async def get_user(self, user_id: str) -> dict[str, Any] | None:
        return self._read()["users"].get(user_id)

    async def get_user_by_email(self, email: str, role: str | None = None) -> dict[str, Any] | None:
        for user in self._read()["users"].values():
            if user.get("email", "").lower() == email.lower() and (role is None or user.get("role") == role):
                return user
        return None

    async def get_session(self, session_id: str) -> dict[str, Any] | None:
        return self._read()["sessions"].get(session_id)

    async def list_jobs(self) -> list[dict[str, Any]]:
        return list(self._read()["jobs"].values())

    async def list_candidates(self) -> list[dict[str, Any]]:
        return list(self._read()["candidates"].values())

    async def list_candidates_for_job(self, job_id: str) -> list[dict[str, Any]]:
        return [item for item in self._read()["candidates"].values() if item.get("job_id") == job_id]

    async def list_sessions_for_candidate(self, candidate_id: str) -> list[dict[str, Any]]:
        sessions = self._read()["sessions"].values()
        return [item for item in sessions if item.get("candidate_id") == candidate_id]

    async def list_sessions(self) -> list[dict[str, Any]]:
        return list(self._read()["sessions"].values())

    async def list_outbox(self) -> list[dict[str, Any]]:
        return self._read()["outbox"]
