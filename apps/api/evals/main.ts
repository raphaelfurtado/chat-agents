import "reflect-metadata";
import { Client } from "langsmith";
import { join } from "node:path";
import { loadApiEnv } from "../scripts/api-env";
import { readAiSettings } from "../src/modules/shared/ai/ai-settings";
import { createChatModel } from "../src/modules/shared/ai/chat-model";
import { runEvals } from "./run-evals";

function fail(message: string): never {
  console.error(`\n[erro] ${message}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const env = loadApiEnv(join(__dirname, "..", "..", "..", ".env"), process.env);
  // The experiment has its own runs; the implicit tracing would record the judge as well.
  process.env.LANGSMITH_TRACING = "false";
  process.env.LANGCHAIN_TRACING_V2 = "false";

  const apiKey = env.LANGSMITH_API_KEY?.trim();
  if (!apiKey)
    fail("Defina LANGSMITH_API_KEY no .env: as avaliações são registradas no LangSmith.");

  const settings = readAiSettings(env);
  const judgeModel = env.EVAL_JUDGE_MODEL?.trim() || settings.chatModel;

  const expertModel = () => createChatModel(settings.chatModel, settings);
  expertModel();
  const judge = createChatModel(judgeModel, settings);
  const endpoint = env.LANGSMITH_ENDPOINT?.trim();

  console.log(
    `→ Avaliando ${settings.chatModel} com o juiz ${judgeModel}. Isto usa as APIs reais...`,
  );
  const { averages, failures, experiment, count } = await runEvals({
    expertModel,
    judge,
    client: new Client({ apiKey, ...(endpoint ? { apiUrl: endpoint } : {}) }),
    record: true,
  });

  console.log(`\nExperimento ${experiment}: ${count} casos.`);
  for (const { key, average, count: graded } of averages) {
    console.log(`  ${key.padEnd(22)} ${average.toFixed(2)} (${graded} casos)`);
  }
  if (failures.length > 0) fail(`Avaliação reprovada:\n  - ${failures.join("\n  - ")}`);
  console.log("\nAvaliação aprovada.");
}

main().catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)));
