const base = process.env.BASE_URL || "http://localhost:3000";

async function run() {
  const health = await fetch(`${base}/api/health`).then((response) => response.json());
  console.log("health", health);

  const seeded = await fetch(`${base}/api/demo/seed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ template: "Founding AI Engineer" }),
  }).then((response) => response.json());
  console.log("created run", seeded.id);

  const started = await fetch(`${base}/api/runs/${seeded.id}/start`, {
    method: "POST",
  }).then((response) => response.json());
  console.log("completed shortlist", started.shortlist.length);

  const state = await fetch(`${base}/api/state`).then((response) => response.json());
  console.log("runs in state", state.runs.length);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
