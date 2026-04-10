import { createServer } from "node:http";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ScreeningEngine } from "./services/screening-engine.js";
import { loadStore, persistStore } from "./services/store.js";
import { createDemoBatch, normalizeBatchInput } from "./services/demo-data.js";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const dataDir = join(rootDir, "data");
const storeFile = join(dataDir, "store.json");

await mkdir(dataDir, { recursive: true });
if (!existsSync(storeFile)) {
  await writeFile(
    storeFile,
    JSON.stringify({ jobs: [], batches: [], candidates: [], runs: [], reports: [] }, null, 2),
    "utf8",
  );
}

const store = await loadStore(storeFile);
const engine = new ScreeningEngine(store, {
  onChange: async () => persistStore(storeFile, store),
});

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body, null, 2));
}

function sendNotFound(res) {
  sendJson(res, 404, { error: "Not found" });
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/health") {
    return sendJson(res, 200, {
      ok: true,
      jobs: store.jobs.length,
      candidates: store.candidates.length,
      runs: store.runs.length,
    });
  }

  if (req.method === "GET" && url.pathname === "/api/state") {
    return sendJson(res, 200, engine.getDashboardState());
  }

  if (req.method === "POST" && url.pathname === "/api/demo/seed") {
    const payload = await readBody(req);
    const run = await engine.createBatch(createDemoBatch(payload));
    return sendJson(res, 201, run);
  }

  if (req.method === "POST" && url.pathname === "/api/batches") {
    const payload = await readBody(req);
    const run = await engine.createBatch(normalizeBatchInput(payload));
    return sendJson(res, 201, run);
  }

  if (req.method === "POST" && url.pathname.startsWith("/api/runs/")) {
    const [, , , runId, action] = url.pathname.split("/");
    if (action !== "start") return sendNotFound(res);
    const run = await engine.startRun(runId);
    if (!run) return sendJson(res, 404, { error: "Run not found" });
    return sendJson(res, 200, run);
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/reports/")) {
    const reportId = url.pathname.split("/").at(-1);
    const report = engine.getReport(reportId);
    if (!report) return sendJson(res, 404, { error: "Report not found" });
    return sendJson(res, 200, report);
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/candidates/")) {
    const candidateId = url.pathname.split("/").at(-1);
    const candidate = store.candidates.find((entry) => entry.id === candidateId);
    if (!candidate) return sendJson(res, 404, { error: "Candidate not found" });
    return sendJson(res, 200, candidate);
  }

  return sendNotFound(res);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost:3000");
  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    if (req.method === "GET" && url.pathname === "/") {
      return sendJson(res, 200, {
        name: "HR Screening Agent API",
        mode: "agent-only",
        message: "UI removed. Use the agent CLI scripts or the API endpoints.",
        endpoints: [
          "GET /api/health",
          "GET /api/state",
          "POST /api/demo/seed",
          "POST /api/batches",
          "POST /api/runs/:id/start",
          "GET /api/candidates/:candidateId",
          "GET /api/reports/:reportId",
        ],
      });
    }
    sendNotFound(res);
  } catch (error) {
    sendJson(res, 500, {
      error: "Unexpected server error",
      detail: error instanceof Error ? error.message : String(error),
    });
  }
});

const port = Number(process.env.PORT || 3000);
server.listen(port, () => {
  console.log(`HR Assistant listening on http://localhost:${port}`);
});
