// Runs inside the n8n container: creates the credentials from the container's
// environment, then imports and publishes the workflows.
//   docker compose exec n8n node /lendloop/setup-n8n.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { N8N_BEARER_TOKEN, RESEND_API_KEY } = process.env;
if (!N8N_BEARER_TOKEN) throw new Error("N8N_BEARER_TOKEN is not set");

const n8n = (...args) => execFileSync("n8n", args, { stdio: "inherit" });
const bearer = (id, name, token) => ({
  id,
  name,
  type: "httpHeaderAuth",
  data: { name: "Authorization", value: `Bearer ${token}` },
});

const dir = mkdtempSync(join(tmpdir(), "lendloop-"));
try {
  const file = join(dir, "credentials.json");
  writeFileSync(
    file,
    JSON.stringify([
      bearer("lendloopConvex01", "Convex Bearer Token", N8N_BEARER_TOKEN),
      bearer("lendloopResend01", "Resend API Key", RESEND_API_KEY || "not-configured"),
    ]),
    { mode: 0o600 }
  );
  n8n("import:credentials", `--input=${file}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

n8n("import:workflow", "--separate", "--input=/lendloop/workflows");
// The error handler goes first: the two others refer to it
for (const id of ["lendloopErrors01", "lendloopRequest1", "lendloopOverdue1"]) {
  n8n("publish:workflow", `--id=${id}`);
}
console.log("\nDone. Restart n8n to load the workflows: docker compose restart n8n");
