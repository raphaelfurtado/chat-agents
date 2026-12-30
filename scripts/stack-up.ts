import { ensureDocker, fail, rootDir, run } from "./lib/infra";

/** The first start also downloads the images and checks the databases. */
const WAIT_SECONDS = "240";

function step(message: string, command: string, args: string[], failure: string): void {
  console.log(`\n→ ${message}`);
  if (run(command, args, { cwd: rootDir }).status !== 0) {
    fail(failure);
  }
}

ensureDocker();
step(
  "Subindo PostgreSQL, Weaviate e observabilidade...",
  process.execPath,
  ["scripts/infra-up.ts"],
  "A infra local não subiu.",
);
step(
  "Aplicando as migrações...",
  process.execPath,
  ["scripts/db-migrate.ts"],
  "As migrações não foram aplicadas.",
);
step(
  "Construindo e subindo a API, o app e o servidor LangGraph...",
  "docker",
  [
    "compose",
    "--profile",
    "app",
    "up",
    "--build",
    "--detach",
    "--wait",
    "--wait-timeout",
    WAIT_SECONDS,
  ],
  "A aplicação não subiu. Se a porta 3000 ou 5173 estiver em uso, encerre o `bun run dev`. Veja os logs com `docker compose --profile app logs`.",
);

const port = (name: string, fallback: string) => process.env[name] || fallback;

console.log("\nAplicação pronta:");
console.log(`  App:       http://localhost:${port("APP_HOST_PORT", "5173")}`);
console.log(`  API:       http://localhost:${port("API_HOST_PORT", "3000")}/api/v1/health`);
console.log(`  LangGraph: http://127.0.0.1:${port("LANGGRAPH_HOST_PORT", "2024")}`);
console.log(
  `  Studio:    https://smith.langchain.com/studio/?baseUrl=http://127.0.0.1:${port("LANGGRAPH_HOST_PORT", "2024")}`,
);
