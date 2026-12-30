import { ensureDocker, fail, run } from "./lib/infra";

ensureDocker();

console.log(
  "→ Derrubando PostgreSQL, Weaviate, stack LGTM e a aplicação em Docker, se estiver no ar (os dados são mantidos)...",
);

if (run("docker", ["compose", "--profile", "app", "down"]).status !== 0) {
  fail("Não foi possível derrubar a infra local com `docker compose down`.");
}

console.log("Infra local encerrada.");
