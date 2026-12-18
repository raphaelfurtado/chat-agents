import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const rootDir = fileURLToPath(new URL("../..", import.meta.url));

interface RunOptions {
  cwd?: string;
  capture?: boolean;
}

interface CommandResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

export function run(command: string, args: string[], options: RunOptions = {}): CommandResult {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? rootDir,
    encoding: "utf8",
    stdio: options.capture ? "pipe" : "inherit",
  });

  if (result.error) {
    return { status: 1, stdout: "", stderr: result.error.message };
  }

  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export function runSupabase(args: string[], options: RunOptions = {}): CommandResult {
  return run(process.execPath, ["x", "supabase", ...args], options);
}

export function fail(message: string): never {
  console.error(`\n[erro] ${message}`);
  process.exit(1);
}

function hasDockerCli(): boolean {
  return run("docker", ["--version"], { capture: true }).status === 0;
}

function isDockerRunning(): boolean {
  return run("docker", ["info"], { capture: true }).status === 0;
}

export function ensureDocker(): void {
  if (!hasDockerCli()) {
    fail("Docker CLI não encontrado. Instale o Docker Desktop e tente novamente.");
  }

  if (!isDockerRunning()) {
    fail("Docker não está em execução. Inicie o Docker Desktop e tente novamente.");
  }
}

export function hasSupabaseCli(): boolean {
  return runSupabase(["--version"], { capture: true }).status === 0;
}

export function ensureSupabaseCli(): void {
  if (!hasSupabaseCli()) {
    fail("Supabase CLI não encontrado. Execute `bun install` na raiz do projeto.");
  }
}

export function isSupabaseRunning(): boolean {
  return runSupabase(["status"], { capture: true }).status === 0;
}
