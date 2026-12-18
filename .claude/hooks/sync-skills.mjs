// Sincroniza skills entre .agents/skills (OpenCode/outros agentes) e .claude/skills (Claude Code).
// Bidirecional: copia skills/arquivos que faltam em um lado e sobrescreve quando o outro lado é mais recente.
// Não apaga nada. Executado pelos hooks em .claude/settings.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const A = path.join(root, ".agents", "skills");
const B = path.join(root, ".claude", "skills");

function syncFiles(src, dst) {
  if (!fs.existsSync(src)) return;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      syncFiles(s, d);
    } else if (entry.isFile()) {
      const sStat = fs.statSync(s);
      const dStat = fs.existsSync(d) ? fs.statSync(d) : null;
      if (!dStat || sStat.mtimeMs > dStat.mtimeMs + 1000) {
        fs.mkdirSync(path.dirname(d), { recursive: true });
        fs.copyFileSync(s, d);
        fs.utimesSync(d, sStat.atime, sStat.mtime);
      }
    }
  }
}

fs.mkdirSync(A, { recursive: true });
fs.mkdirSync(B, { recursive: true });
syncFiles(A, B);
syncFiles(B, A);
