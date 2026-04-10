# HR Screening Agent

Please find the demo url of the project here : https://drive.google.com/file/d/130cFZ_d4BC-SH07dF1a12q_dZYGp_S5n/view?usp=sharing

This repository now contains the requested Python-first monorepo structure for an autonomous AI HR screening system.

## Current state

Implemented in code:

- `backend/api/main.py`
- `backend/pipeline/state.py`
- `backend/pipeline/graph.py`
- `backend/pipeline/nodes/*`
- `backend/integrations/*`
- `backend/utils/*`
- `backend/pipeline/backtesting.py`
- `backend/tests/test_backtesting.py`
- `docker-compose.yml`
- `infra/main.bicep`

## Important note

The repository now has real production-shaped code paths for FastAPI, LangGraph orchestration, parsing, scheduling, reporting, and service clients. However, fully live end-to-end behavior for Azure OpenAI realtime, Teams Bot join, Graph meeting creation, SMTP delivery, and Claude evaluation still depends on valid secrets and network access.

In this sandbox I can build and wire those paths, but I cannot execute the real cloud integrations without credentials.

## Run locally

```bash
docker compose up
```

Or install backend dependencies and run:

```bash
uvicorn backend.api.main:app --reload
```

## API summary

- `POST /api/jobs`
- `POST /api/jobs/{job_id}/candidates`
- `GET /api/jobs/{job_id}/status`
- `GET /api/candidates/{candidate_id}/report`
- `GET /api/candidates/{candidate_id}/scorecard`
- `GET /api/jobs/{job_id}/ranked`
- `WS /api/ws/dashboard`
- `POST /api/webhooks/teams`

All HTTP endpoints expect Bearer auth using `SECRET_KEY`.
