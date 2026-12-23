// Verifica se as vertical slices de apps/api/src/modules seguem o padrão de references/architecture.md.
// Uso: node check-slices.mjs [slice...] [--json]. Sai com 0 sem violações, 1 com violações, 2 em erro de uso.
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith("--"));
const modulesDir = path.resolve("apps/api/src/modules");
const LAYERS = ["domain", "application", "infrastructure", "interface"];
const INNER = {
  domain: ["domain"],
  application: ["application", "domain"],
  interface: ["interface", "application", "domain"],
  infrastructure: ["infrastructure", "domain"],
};
const ROUTE = /^\s*@(Get|Post|Put|Patch|Delete|Options|Head|All|Sse)\s*\(/gm;
const violations = [];

function fail(message) {
  console.error(message);
  process.exit(2);
}

if (!fs.existsSync(modulesDir)) fail(`Rode a partir da raiz do repositório: ${modulesDir} não existe.`);

const allSlices = fs
  .readdirSync(modulesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== "shared")
  .map((entry) => entry.name);
const unknown = names.filter((name) => !allSlices.includes(name));
if (unknown.length > 0) fail(`Slice inexistente: ${unknown.join(", ")}. Slices: ${allSlices.join(", ")}`);
const slices = names.length > 0 ? names : allSlices;

const isTest = (file) => /\.(spec|test|e2e-spec)\.ts$/.test(file);
const lineAt = (source, index) => source.slice(0, index).split("\n").length;

function report(rule, slice, file, line, message) {
  const relative = path.relative(process.cwd(), file).replaceAll("\\", "/");
  violations.push({ rule, slice, file: relative, line, message });
}

function filesIn(dir) {
  return fs.readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
    .map((entry) => path.join(entry.parentPath, entry.name));
}

/** Apaga comentários sem mudar as posições, para que exemplos em comentários não contem. */
function readCode(file) {
  return fs
    .readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/[^\n]*/g, (text) => text.replace(/[^\n]/g, " "));
}

function importsOf(source) {
  const pattern = /(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g;
  return [...source.matchAll(pattern)].map((match) => ({
    target: match[1],
    line: lineAt(source, match.index),
  }));
}

/** Onde um arquivo de modules/ está: ["auth", "domain"], ["shared", "http"] ou ["auth", "auth.module"]. */
function locate(file) {
  const parts = path.relative(modulesDir, file).split(path.sep);
  return parts[0] === ".." ? null : { module: parts[0], area: parts[1]?.replace(/\.ts$/, "") };
}

function externalAllowed(layer, name) {
  if (layer === "infrastructure") return true;
  if (layer === "domain") return name.startsWith("node:");
  if (layer === "application") return name.startsWith("node:") || name === "@nestjs/common";
  return name.startsWith("node:") || name.startsWith("@nestjs/") || name === "zod" || name === "rxjs";
}

function sharedAllowed(layer, area) {
  if (layer === "infrastructure") return true;
  if (layer === "application") return area !== "database" && area !== "supabase";
  return layer === "interface" && area === "http";
}

function checkImports(slice, layer, file, source) {
  for (const { target, line } of importsOf(source)) {
    if (!target.startsWith(".")) {
      if (!externalAllowed(layer, target)) {
        report("layer-dependency", slice, file, line, `${layer} não pode importar "${target}"`);
      }
      continue;
    }

    const found = locate(path.resolve(path.dirname(file), target));
    if (!found) {
      report("layer-dependency", slice, file, line, `${layer} importa fora de modules/: "${target}"`);
    } else if (found.module === "shared") {
      if (!sharedAllowed(layer, found.area)) {
        report("layer-dependency", slice, file, line, `${layer} não pode importar shared/${found.area}`);
      }
    } else if (found.module === slice) {
      if (!INNER[layer].includes(found.area)) {
        report("layer-dependency", slice, file, line, `${layer} não pode importar ${found.area}`);
      }
    } else if (found.area !== "domain" && found.area !== "interface") {
      report("slice-boundary", slice, file, line, `import de detalhe interno de ${found.module}: "${target}"`);
    } else if (!INNER[layer].includes(found.area)) {
      report("layer-dependency", slice, file, line, `${layer} não pode importar ${found.area} de ${found.module}`);
    }
  }
}

function classesOf(source) {
  return [...source.matchAll(/^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+(\w+)/gm)].map(
    (match) => match[1],
  );
}

function checkShape(rule, slice, file, source, suffix, method) {
  const classes = classesOf(source);
  const hasMethod = new RegExp(`^\\s*(?:public\\s+)?(?:async\\s+)?${method}\\s*[(<]`, "m").test(source);
  if (classes.length !== 1 || !classes[0].endsWith(suffix) || !hasMethod) {
    report(rule, slice, file, 1, `esperada uma única classe *${suffix} com ${method}(); encontrado: ${classes.join(", ") || "nenhuma classe"}`);
  }
  return classes;
}

function checkSlice(slice) {
  const root = path.join(modulesDir, slice);
  const useCases = new Map();
  const users = new Map();

  for (const file of filesIn(root)) {
    const parts = path.relative(root, file).split(path.sep);
    const name = parts.at(-1);
    if (isTest(name)) continue;

    const source = readCode(file);
    const layer = parts.length > 1 ? parts[0] : null;

    if (layer && LAYERS.includes(layer)) {
      checkImports(slice, layer, file, source);
    } else if (layer || !name.endsWith(".module.ts")) {
      report("slice-layout", slice, file, 1, "arquivo fora das camadas interface, application, domain e infrastructure");
    }

    if (name.endsWith(".use-case.ts")) {
      if (layer !== "application") report("slice-layout", slice, file, 1, "use case fora de application/");
      for (const useCase of checkShape("use-case-shape", slice, file, source, "UseCase", "execute")) {
        useCases.set(useCase, file);
      }
    }

    const routes = [...source.matchAll(ROUTE)];
    const isHandler = name.endsWith(".handler.ts") && layer === "interface";

    if (isHandler) {
      checkShape("handler-shape", slice, file, source, "Handler", "handle");
      if (routes.length !== 1) report("one-handler", slice, file, 1, `handler com ${routes.length} rotas; esperada 1`);

      const injected = [...source.matchAll(/@Inject\(\s*(\w+UseCase)\s*\)/g)].map((match) => match[1]);
      if (injected.length !== 1) {
        report("one-to-one", slice, file, 1, `handler com ${injected.length} use cases injetados; esperado 1`);
      }
      for (const useCase of injected) users.set(useCase, [...(users.get(useCase) ?? []), name]);
    } else if (routes.length > 0) {
      const line = lineAt(source, routes[0].index + routes[0][0].search(/@/));
      report("one-handler", slice, file, line, `${routes.length} rota(s) fora de um interface/*.handler.ts`);
    }
  }

  for (const [useCase, file] of useCases) {
    const handlers = users.get(useCase) ?? [];
    if (handlers.length !== 1) {
      report("one-to-one", slice, file, 1, `${useCase} usado por ${handlers.length} handlers; esperado 1`);
    }
  }
}

for (const slice of slices) checkSlice(slice);

const sharedDir = path.join(modulesDir, "shared");
if (names.length === 0 && fs.existsSync(sharedDir)) {
  for (const file of filesIn(sharedDir).filter((entry) => !isTest(entry))) {
    for (const { target, line } of importsOf(readCode(file))) {
      const found = target.startsWith(".") ? locate(path.resolve(path.dirname(file), target)) : null;
      if (found && found.module !== "shared") {
        report("slice-boundary", "shared", file, line, `shared não pode importar a slice ${found.module}`);
      }
    }
  }
}

if (args.includes("--json")) {
  console.log(JSON.stringify({ slices, violations }, null, 2));
} else {
  for (const { rule, file, line, message } of violations) console.log(`${file}:${line}  [${rule}]  ${message}`);
  console.log(`\n${violations.length} violação(ões) em ${slices.length} slice(s): ${slices.join(", ")}`);
}
process.exit(violations.length > 0 ? 1 : 0);
