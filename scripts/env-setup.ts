import { constants, copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { rootDir } from "./lib/infra";

const target = join(rootDir, ".env");

if (existsSync(target)) {
  console.log("O .env já existe e não foi alterado.");
} else {
  copyFileSync(join(rootDir, ".env.example"), target, constants.COPYFILE_EXCL);
  console.log("Criado o .env a partir do .env.example.");
}
