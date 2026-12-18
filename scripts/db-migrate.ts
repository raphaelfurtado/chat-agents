import { mkdirSync } from "node:fs";
import { join } from "node:path";
import {
  ensureDocker,
  ensureSupabaseCli,
  fail,
  isSupabaseRunning,
  rootDir,
  runSupabase,
} from "./lib/infra";

ensureDocker();
ensureSupabaseCli();

mkdirSync(join(rootDir, "supabase", "migrations"), { recursive: true });

if (!isSupabaseRunning()) {
  fail(
    "Supabase local não está em execução. Execute `bun run infra:up` antes de aplicar migrações.",
  );
}

console.log("→ Aplicando migrações pendentes no banco local do Supabase...");
const result = runSupabase(["migration", "up", "--local"]);

if (result.status !== 0) {
  fail("Não foi possível aplicar as migrações pendentes.");
}

console.log("Migrações aplicadas (ou nenhuma pendente).");
