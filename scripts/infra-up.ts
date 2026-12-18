import { ensureDocker, ensureSupabaseCli, fail, run, runSupabase } from "./lib/infra";

ensureDocker();
ensureSupabaseCli();

console.log("→ Subindo stack LGTM (Grafana, Loki, Tempo e Mimir)...");
const compose = run("docker", ["compose", "up", "-d"]);

if (compose.status !== 0) {
  fail("Não foi possível subir a stack LGTM com `docker compose up -d`.");
}

console.log("→ Subindo Supabase local...");
const supabase = runSupabase(["start"]);

if (supabase.status !== 0) {
  fail("Não foi possível subir o Supabase local com `supabase start`.");
}

console.log("\nInfra local pronta:");
console.log("  Grafana:      http://localhost:3002 (admin/admin)");
console.log("  Supabase API: http://127.0.0.1:54321");
console.log("  Supabase DB:  postgresql://postgres:postgres@127.0.0.1:54322/postgres");
