import { ensureDocker, fail, run } from "./lib/infra";

ensureDocker();

console.log("→ Subindo PostgreSQL, Weaviate e stack LGTM (Grafana, Loki, Tempo e Mimir)...");
// Without the `app` profile, the API, the app and the LangGraph server stay out of it, so that
// `bun run dev` can use their ports. `--wait` only returns when Postgres is healthy, so migrations can run right after.
const compose = run("docker", ["compose", "up", "--detach", "--wait", "--wait-timeout", "120"]);

if (compose.status !== 0) {
  fail("Não foi possível subir a infra local com `docker compose up`.");
}

console.log("\nInfra local pronta:");
console.log("  Grafana:    http://localhost:3002 (admin/admin)");
console.log("  PostgreSQL: 127.0.0.1:5432, banco chat_agents (postgres/postgres)");
console.log("  Weaviate:   http://127.0.0.1:8080");
