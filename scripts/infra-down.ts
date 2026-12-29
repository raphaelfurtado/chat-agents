import { ensureDocker, fail, run } from "./lib/infra";

ensureDocker();

console.log("→ Derrubando PostgreSQL e stack LGTM (os dados são mantidos)...");

if (run("docker", ["compose", "down"]).status !== 0) {
  fail("Não foi possível derrubar a infra local com `docker compose down`.");
}

console.log("Infra local encerrada.");
