import { join } from "node:path";
import { databaseUrlFrom, loadApiEnv } from "../apps/api/scripts/api-env";
import { describeDatabaseError, migrateDatabase } from "../apps/api/scripts/database";
import { fail, rootDir } from "./lib/infra";

function targetDatabase(): URL {
  try {
    return databaseUrlFrom(loadApiEnv(join(rootDir, ".env"), process.env));
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

const url = targetDatabase();
console.log(`→ Aplicando migrações pendentes em ${url.host}${url.pathname}...`);

try {
  const applied = await migrateDatabase(url, join(rootDir, "apps", "api", "migrations"));

  for (const name of applied) {
    console.log(`  ${name}`);
  }
  console.log(applied.length > 0 ? "Migrações aplicadas." : "Nenhuma migração pendente.");
} catch (error) {
  fail(
    `Não foi possível aplicar as migrações: ${describeDatabaseError(error)}\nSe o banco for o local, confira se ele está no ar com \`bun run infra:up\`.`,
  );
}
