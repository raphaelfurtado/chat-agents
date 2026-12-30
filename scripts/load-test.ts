import { type ChildProcess, spawn } from "node:child_process";
import { closeSync, mkdirSync, mkdtempSync, openSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { type AiSink, startAiSink } from "../apps/api/scripts/ai-sink";
import { databaseUrlFrom, loadApiEnv } from "../apps/api/scripts/api-env";
import { deleteAccountsByEmailDomain, describeDatabaseError } from "../apps/api/scripts/database";
import { deleteVectorsOf } from "../apps/api/scripts/vectors";
import { ensureDocker, fail, rootDir, run } from "./lib/infra";
import { type MailSink, startMailSink } from "./lib/mail-sink";

const K6_IMAGE = "grafana/k6:2.4.0";
const PROFILES = ["smoke", "load", "stress", "soak"];
const API_PORT = 3010;
const MAIL_SINK_PORT = 3011;
const DEFAULT_WEAVIATE_URL = "http://127.0.0.1:8080";
/** Reserved domain (RFC 2606): no real account can have it, so the cleanup is safe. */
const EMAIL_DOMAIN = "k6.chat-agents.test";
const API_START_TIMEOUT_MILLIS = 30_000;
/** The API exports metrics every 15 s; stopping it earlier would lose the end of the test. */
const LAST_EXPORT_WAIT_MILLIS = 17_000;

/** Whatever the .env has, the fake providers know how to ask for media only as Claude. */
const FAKE_MODELS = { CHAT_MODEL: "claude-haiku-5-5", VISION_MODEL: "claude-haiku-5-5" };

const USAGE = `Uso: bun run load:test [${PROFILES.join(" | ")}] [--email-failure-rate 0.02] [--keep-data]`;

function readOptions() {
  try {
    const { positionals, values } = parseArgs({
      args: process.argv.slice(2),
      allowPositionals: true,
      options: {
        "email-failure-rate": { type: "string", default: "0.02" },
        "keep-data": { type: "boolean", default: false },
      },
    });
    const profile = positionals[0] ?? "load";
    const emailFailureRate = Number(values["email-failure-rate"]);

    if (positionals.length > 1 || !PROFILES.includes(profile)) {
      throw new Error("Perfil inválido.");
    }
    if (!(emailFailureRate >= 0 && emailFailureRate <= 1)) {
      throw new Error("--email-failure-rate deve estar entre 0 e 1.");
    }

    return { profile, emailFailureRate, keepData: values["keep-data"] };
  } catch (error) {
    return fail(`${error instanceof Error ? error.message : error}\n${USAGE}`);
  }
}

const options = readOptions();
const children = new Set<ChildProcess>();
const interruption = new AbortController();

function sleep(millis: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, millis));
}

function localDatabaseUrl(env: NodeJS.ProcessEnv): URL {
  try {
    return databaseUrlFrom(env);
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

function apiEnv(): NodeJS.ProcessEnv {
  const env = loadApiEnv(join(rootDir, ".env"), process.env);

  if (!["127.0.0.1", "localhost"].includes(localDatabaseUrl(env).hostname)) {
    fail("DATABASE_URL deve apontar para um banco local: o teste cria e apaga contas.");
  }
  if (!env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT) {
    console.warn("[aviso] Sem as variáveis OTEL_* no .env, os dashboards não recebem dados.");
  }

  return {
    ...env,
    PORT: String(API_PORT),
    NODE_ENV: "development",
    // Same service.name as the dev API, so the dashboards show it; the instance keeps the
    // metrics of the two processes apart.
    OTEL_RESOURCE_ATTRIBUTES: "service.instance.id=load-test",
    // Fake credentials: even if the redirect broke, no email could reach the real account.
    MAILTRAP_API_TOKEN: "load-test",
    MAILTRAP_SANDBOX_ID: "1",
    LOAD_TEST_MAIL_SINK_URL: `http://127.0.0.1:${MAIL_SINK_PORT}`,
  };
}

function start(command: string, args: string[], settings: Parameters<typeof spawn>[2]) {
  const child = spawn(command, args, { cwd: rootDir, ...settings });
  children.add(child);
  child.once("exit", () => children.delete(child));

  return child;
}

async function startApi(env: NodeJS.ProcessEnv, logFile: string): Promise<ChildProcess> {
  const log = openSync(logFile, "w");
  const child = start(
    "node",
    ["--require", join(rootDir, "load", "redirect-mailtrap.cjs"), "dist/main.js"],
    { cwd: join(rootDir, "apps", "api"), env, stdio: ["ignore", log, log] },
  );
  closeSync(log);

  const deadline = Date.now() + API_START_TIMEOUT_MILLIS;
  while (Date.now() < deadline && child.exitCode === null && !interruption.signal.aborted) {
    try {
      if ((await fetch(`http://127.0.0.1:${API_PORT}/api/v1/health`)).ok) {
        return child;
      }
    } catch {
      // Not listening yet.
    }
    await sleep(300);
  }

  throw new Error(`A API do teste não subiu. Veja ${logFile}`);
}

function runK6(): Promise<number> {
  const k6 = start(
    "docker",
    [
      "run",
      "--rm",
      "--init",
      "--add-host=host.docker.internal:host-gateway",
      `--volume=${join(rootDir, "load", "k6")}:/scripts:ro`,
      `--env=PROFILE=${options.profile}`,
      `--env=API_URL=http://host.docker.internal:${API_PORT}`,
      `--env=MAIL_SINK_URL=http://host.docker.internal:${MAIL_SINK_PORT}`,
      `--env=EMAIL_DOMAIN=${EMAIL_DOMAIN}`,
      K6_IMAGE,
      "run",
      "--quiet",
      "--no-usage-report",
      "/scripts/main.js",
    ],
    { stdio: "inherit" },
  );

  return new Promise((resolve, reject) => {
    k6.once("error", reject);
    k6.once("exit", (code) => resolve(code ?? 1));
  });
}

async function deleteTestAccounts(): Promise<void> {
  let userIds: string[];
  try {
    userIds = await deleteAccountsByEmailDomain(databaseUrlFrom(env), EMAIL_DOMAIN);
    console.log(`→ Contas do teste apagadas do banco local: ${userIds.length}.`);
  } catch (error) {
    console.error(
      `[aviso] Contas @${EMAIL_DOMAIN} não foram apagadas: ${describeDatabaseError(error)}`,
    );
    return;
  }

  try {
    const count = await deleteVectorsOf(weaviateUrl, userIds);
    console.log(`→ Contas do teste com vetores apagados do Weaviate: ${count}.`);
  } catch (error) {
    console.error(`[aviso] Os vetores do teste não foram apagados: ${error}`);
  }
}

process.on("SIGINT", () => {
  // Ctrl+C also reaches the children; the `finally` below closes what is left.
  interruption.abort();
});

ensureDocker();
const env = apiEnv();
const weaviateUrl = env.WEAVIATE_URL || DEFAULT_WEAVIATE_URL;
if (!["127.0.0.1", "localhost"].includes(URL.parse(weaviateUrl)?.hostname ?? "")) {
  fail("WEAVIATE_URL deve apontar para um Weaviate local: o teste cria e apaga vetores.");
}
const resultsDir = join(rootDir, "load", "results");
const logFile = join(resultsDir, "api.log");
mkdirSync(resultsDir, { recursive: true });

console.log("→ Compilando a API...");
if (run(process.execPath, ["run", "--cwd", "apps/api", "build"]).status !== 0) {
  fail("O build da API falhou.");
}

let sink: MailSink | undefined;
let aiSink: AiSink | undefined;
const storageDir = mkdtempSync(join(tmpdir(), "chat-agents-load-"));
let exitCode = 1;

try {
  sink = await startMailSink(MAIL_SINK_PORT, options.emailFailureRate);
  console.log(`→ Subindo a API do teste em http://localhost:${API_PORT} (log em ${logFile})...`);
  // The answers arrive in parts, as from a real provider, but no provider is ever called.
  aiSink = await startAiSink({ delayMillis: 50 });
  await startApi({ ...env, ...aiSink.env, ...FAKE_MODELS, STORAGE_DIR: storageDir }, logFile);

  console.log(`→ Rodando o k6 com o perfil "${options.profile}". Acompanhe em:`);
  console.log("  http://localhost:3002/d/chat-agents-api?from=now-15m&to=now&refresh=10s");
  exitCode = await runK6();
  console.log(`→ E-mails recebidos pelo servidor falso: ${sink.received()}`);

  if (!interruption.signal.aborted) {
    console.log("→ Aguardando a API exportar as últimas métricas...");
    await sleep(LAST_EXPORT_WAIT_MILLIS);
  }
} catch (error) {
  console.error(`\n[erro] ${error instanceof Error ? error.message : error}`);
} finally {
  for (const child of children) {
    child.kill();
  }
  await sink?.close();
  await aiSink?.close();

  if (!options.keepData) {
    await deleteTestAccounts();
    try {
      rmSync(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (error) {
      console.error(`[aviso] A pasta ${storageDir} não foi apagada: ${error}`);
    }
  }
}

process.exit(exitCode);
