import { spawn } from "node:child_process";
import { fail } from "./lib/infra";

// O stdout é o canal do protocolo MCP: mensagens deste script devem ir somente para o stderr.
const token = process.env.GRAFANA_SERVICE_ACCOUNT_TOKEN?.trim();

if (!token) {
  fail(
    "GRAFANA_SERVICE_ACCOUNT_TOKEN não definido. Crie um token no seu Grafana local e adicione-o ao `.env` (ver README, seção MCP do Grafana).",
  );
}

// Dentro do container, localhost é o próprio container, e não a máquina do dev.
const url = new URL(process.env.GRAFANA_URL || "http://localhost:3002");

if (["localhost", "127.0.0.1"].includes(url.hostname)) {
  url.hostname = "host.docker.internal";
}

// `-e NOME` sem valor herda do ambiente, mantendo o token fora dos argumentos do processo.
const child = spawn(
  "docker",
  [
    "run",
    "--rm",
    "-i",
    "--add-host=host.docker.internal:host-gateway",
    "-e",
    "GRAFANA_URL",
    "-e",
    "GRAFANA_SERVICE_ACCOUNT_TOKEN",
    "grafana/mcp-grafana:2.10.0",
    "-t",
    "stdio",
    "--disable-write",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      GRAFANA_URL: url.origin,
      GRAFANA_SERVICE_ACCOUNT_TOKEN: token,
    },
  },
);

child.on("error", (error) => fail(`Não foi possível executar o Docker: ${error.message}`));
child.on("exit", (code) => process.exit(code ?? 1));
