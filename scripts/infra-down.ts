import { fail, hasSupabaseCli, isSupabaseRunning, run, runSupabase } from "./lib/infra";

let hasFailure = false;

const dockerAvailable = run("docker", ["--version"], { capture: true }).status === 0;
const dockerRunning = dockerAvailable && run("docker", ["info"], { capture: true }).status === 0;

if (!dockerAvailable) {
  console.warn("[aviso] Docker CLI não encontrado; pulando a stack LGTM.");
} else if (!dockerRunning) {
  console.warn("[aviso] Docker não está em execução; pulando a stack LGTM.");
} else {
  console.log("→ Derrubando stack LGTM...");
  const compose = run("docker", ["compose", "down"]);

  if (compose.status !== 0) {
    console.error("[erro] Falha ao derrubar a stack LGTM.");
    hasFailure = true;
  }
}

if (!hasSupabaseCli()) {
  console.warn("[aviso] Supabase CLI não encontrado; pulando o Supabase local.");
} else if (!isSupabaseRunning()) {
  console.log("Supabase local já está parado.");
} else {
  console.log("→ Derrubando Supabase local...");
  const supabase = runSupabase(["stop"]);

  if (supabase.status !== 0) {
    console.error("[erro] Falha ao derrubar o Supabase local.");
    hasFailure = true;
  }
}

if (hasFailure) {
  fail("Alguns serviços não puderam ser derrubados. Verifique as mensagens acima.");
}

console.log("Infra local encerrada.");
