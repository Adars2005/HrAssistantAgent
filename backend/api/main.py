from __future__ import annotations

import os
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile, WebSocket
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.integrations.cosmos_db import CosmosRepository
from backend.pipeline.graph import ScreeningGraph
from backend.services.app_service import AppService

app = FastAPI(title="HR Screening Agent")
security = HTTPBearer(auto_error=False)
repository = CosmosRepository()
screening_graph = ScreeningGraph(repository)
service = AppService(repository, screening_graph)
static_dir = Path("backend/api/static")


def require_token(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(security)]) -> None:
    secret = os.getenv("SECRET_KEY", "dev-secret")
    if not credentials or credentials.credentials != secret:
        raise HTTPException(status_code=401, detail="Invalid bearer token")


@app.on_event("startup")
async def startup() -> None:
    await service.bootstrap_demo_users()


@app.get("/", response_class=HTMLResponse)
@app.get("/hr", response_class=HTMLResponse)
@app.get("/candidate", response_class=HTMLResponse)
@app.get("/candidate/interview/{token}", response_class=HTMLResponse)
async def web_app(token: str | None = None):
    return static_dir.joinpath("index.html").read_text(encoding="utf-8")


@app.get("/static/{asset_path:path}")
async def static_asset(asset_path: str):
    file_path = static_dir / asset_path
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Asset not found")
    return FileResponse(file_path)


@app.post("/api/auth/login")
async def login(payload: dict):
    user = await service.authenticate(payload.get("email", ""), payload.get("password", ""), payload.get("role", ""))
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {"token": os.getenv("SECRET_KEY", "dev-secret"), "user": user}


@app.post("/api/demo/seed")
async def seed_demo(_: None = Depends(require_token)):
    return await service.seed_demo_batch()


@app.get("/api/health")
async def health():
    return {"ok": True}


@app.get("/api/hr/dashboard")
async def hr_dashboard(_: None = Depends(require_token)):
    return await service.hr_dashboard()


@app.get("/api/candidate/dashboard/{candidate_id}")
async def candidate_dashboard(candidate_id: str, _: None = Depends(require_token)):
    return await service.candidate_dashboard(candidate_id)


@app.get("/api/candidate/by-token/{token}")
async def candidate_by_token(token: str):
    candidates = await repository.list_candidates()
    for candidate in candidates:
        if candidate.get("interview_token") == token:
            return candidate
    raise HTTPException(status_code=404, detail="Candidate not found")


@app.post("/api/jobs")
async def upload_job(file: UploadFile = File(...), _: None = Depends(require_token)):
    from dataclasses import asdict

    try:
        return asdict(await service.create_job_from_upload(file.filename, await file.read()))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Job upload failed: {exc}") from exc


@app.post("/api/jobs/text")
async def create_job_from_text(payload: dict, _: None = Depends(require_token)):
    from dataclasses import asdict

    return asdict(
        await service.create_job_from_text(
            payload.get("title", ""),
            payload.get("jd_text", ""),
            payload.get("company_name", ""),
        )
    )


@app.post("/api/jobs/{job_id}/candidates")
async def upload_candidates(
    job_id: str,
    files: list[UploadFile] = File(...),
    email_text: str = Form(""),
    email_file: UploadFile | None = File(None),
    _: None = Depends(require_token),
):
    job_data = await repository.get_job(job_id)
    if not job_data:
        raise HTTPException(status_code=404, detail="Job not found")
    from backend.pipeline.state import JobRecord

    job = JobRecord(**job_data)
    candidates = []
    email_overrides = service.extract_candidate_emails(
        text=email_text,
        file_name=email_file.filename if email_file else "",
        content=await email_file.read() if email_file else None,
    )
    for file in files:
        try:
            override_email = email_overrides[len(candidates)] if len(email_overrides) > len(candidates) else ""
            candidate = await service.create_candidate_from_upload(job, file.filename, await file.read(), override_email)
            candidates.append(candidate)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Candidate upload failed for {file.filename}: {exc}") from exc
    return {"job_id": job_id, "candidates": [candidate.candidate_id for candidate in candidates]}


@app.get("/api/jobs/{job_id}/status")
async def job_status(job_id: str, _: None = Depends(require_token)):
    return {"job_id": job_id, "candidates": await repository.list_candidates_for_job(job_id)}


@app.get("/api/candidates/{candidate_id}/report")
async def candidate_report(candidate_id: str, _: None = Depends(require_token)):
    candidate = await repository.get_candidate(candidate_id)
    if not candidate or not candidate.get("report_pdf_path"):
        raise HTTPException(status_code=404, detail="Report not found")
    return FileResponse(candidate["report_pdf_path"])


@app.get("/api/candidates/{candidate_id}/scorecard")
async def candidate_scorecard(candidate_id: str, _: None = Depends(require_token)):
    candidate = await repository.get_candidate(candidate_id)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return candidate.get("scorecard", {})


@app.get("/api/jobs/{job_id}/ranked")
async def ranked(job_id: str, _: None = Depends(require_token)):
    candidates = await repository.list_candidates_for_job(job_id)
    proceed = [item for item in candidates if item.get("scorecard", {}).get("verdict") == "PROCEED"]
    proceed.sort(key=lambda item: item.get("scorecard", {}).get("confidence_score", 0), reverse=True)
    return proceed[:20]


@app.post("/api/interviews/{candidate_id}/start")
async def start_interview(candidate_id: str):
    return await service.create_interview_session(candidate_id)


@app.post("/api/interviews/{session_id}/answer")
async def answer_interview(session_id: str, payload: dict):
    return await service.record_interview_turn(session_id, payload.get("answer", ""))


@app.post("/api/interviews/{session_id}/complete")
async def complete_interview(session_id: str):
    return await service.complete_interview(session_id)


@app.websocket("/api/ws/dashboard")
async def dashboard_socket(websocket: WebSocket):
    await websocket.accept()
    await websocket.send_json({"message": "dashboard websocket connected"})
    await websocket.close()


@app.post("/api/webhooks/teams")
async def teams_webhook(payload: dict):
    return {"ok": True, "received": payload}
