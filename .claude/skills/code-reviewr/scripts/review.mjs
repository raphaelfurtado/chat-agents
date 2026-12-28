#!/usr/bin/env node
// Prepara, valida, publica e limpa a revisão de um PR do GitHub (skill code-reviewr).
//
//   node review.mjs prepare <url-do-pr>
//   node review.mjs publish <run-dir> [--dry-run] [--as <login>] [--again]
//   node review.mjs cleanup <run-dir>
//
// Saídas: 0 ok | 1 erro | 2 review.json inválido | 3 autor não pode revisar o próprio PR
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Conventional Comments: https://conventionalcomments.org */
export const LABELS = [
  "praise",
  "nitpick",
  "suggestion",
  "issue",
  "todo",
  "question",
  "thought",
  "chore",
  "note",
];
const NEVER_BLOCKING = new Set(["praise", "nitpick", "thought", "note"]);

/** Áreas obrigatórias em toda revisão e o nome mostrado no comentário geral. */
export const REQUIRED_AREAS = {
  patterns: "Padrões",
  performance: "Performance",
  functionality: "Bug/Funcionalidade",
  readability: "Legibilidade",
  a11y: "Acessibilidade",
  i18n: "I18n",
  qa: "QA (testes)",
  o11y: "O11y",
};
const EXTRA_AREAS = {
  security: "Segurança",
  data: "Dados e migrações",
  api: "Contrato de API",
  docs: "Documentação",
  deps: "Dependências",
  infra: "Infra e configuração",
};
export const AREAS = { ...REQUIRED_AREAS, ...EXTRA_AREAS };

export function parsePrUrl(url) {
  const match = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)(?:[/?#].*)?$/.exec(
    String(url ?? "").trim(),
  );
  if (!match) {
    throw new Error(
      `Link de PR inválido: "${url ?? ""}". Use https://github.com/<owner>/<repo>/pull/<número>.`,
    );
  }
  return { owner: match[1], repo: match[2], number: Number(match[3]) };
}

/** Linhas do patch que aceitam comentário, com o hunk de cada uma. */
export function commentableLines(patch) {
  const lines = { LEFT: new Map(), RIGHT: new Map() };
  let left = 0;
  let right = 0;
  let hunk = -1;

  for (const row of (patch ?? "").split("\n")) {
    const header = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(row);
    if (header) {
      left = Number(header[1]);
      right = Number(header[2]);
      hunk += 1;
    } else if (row.startsWith("+")) {
      lines.RIGHT.set(right++, hunk);
    } else if (row.startsWith("-")) {
      lines.LEFT.set(left++, hunk);
    } else if (row.startsWith(" ")) {
      lines.LEFT.set(left++, hunk);
      lines.RIGHT.set(right++, hunk);
    }
  }
  return lines;
}

const isText = (value) => typeof value === "string" && value.trim().length > 0;

/** Confere o review.json do agente. Devolve a lista de erros (vazia = válido). */
export function validateReview(review, files) {
  const errors = [];
  const byPath = new Map(files.map((file) => [file.path, file]));

  if (!isText(review?.summary)) errors.push("summary: obrigatório");
  if (!Array.isArray(review?.comments)) errors.push("comments: deve ser uma lista");
  if (!Array.isArray(review?.generalFindings)) errors.push("generalFindings: deve ser uma lista");
  for (const area of Object.keys(REQUIRED_AREAS)) {
    if (!isText(review?.coverage?.[area])) {
      errors.push(`coverage.${area}: diga o que foi verificado ou por que não se aplica`);
    }
  }
  for (const area of Object.keys(review?.coverage ?? {})) {
    if (!Object.hasOwn(AREAS, area)) errors.push(`coverage.${area}: área desconhecida`);
  }

  const checkFinding = (finding, at) => {
    if (!LABELS.includes(finding?.label)) errors.push(`${at}.label: use ${LABELS.join(", ")}`);
    if (!Object.hasOwn(AREAS, finding?.area ?? "")) {
      errors.push(`${at}.area: use ${Object.keys(AREAS).join(", ")}`);
    }
    if (!isText(finding?.subject)) errors.push(`${at}.subject: obrigatório`);
    if (typeof finding?.blocking !== "boolean") {
      errors.push(`${at}.blocking: use true ou false`);
    } else if (finding.label === "issue" && !finding.blocking) {
      errors.push(`${at}: issue sempre bloqueia; se não bloqueia, use suggestion`);
    } else if (NEVER_BLOCKING.has(finding.label) && finding.blocking) {
      errors.push(`${at}: ${finding.label} nunca bloqueia; se bloqueia, use issue`);
    }
    if (finding?.blocking && !isText(finding?.discussion)) {
      errors.push(`${at}.discussion: obrigatório quando bloqueia (cenário, impacto e correção)`);
    }
  };

  for (const [index, comment] of (review?.comments ?? []).entries()) {
    const at = `comments[${index}]`;
    checkFinding(comment, at);

    const file = byPath.get(comment?.path);
    if (!file) {
      errors.push(`${at}.path: "${comment?.path}" não está no PR; use generalFindings`);
      continue;
    }
    const side = comment.side ?? "RIGHT";
    if (side !== "RIGHT" && side !== "LEFT") {
      errors.push(`${at}.side: use RIGHT ou LEFT`);
      continue;
    }
    const lines = commentableLines(file.patch)[side];
    if (!lines.has(comment.line)) {
      errors.push(
        `${at}.line: ${comment.path}:${comment.line} (${side}) não está no diff; use uma linha do diff ou generalFindings`,
      );
    } else if (comment.startLine !== undefined) {
      if (!(comment.startLine < comment.line)) {
        errors.push(`${at}.startLine: deve ser menor que line`);
      } else if (lines.get(comment.startLine) !== lines.get(comment.line)) {
        errors.push(`${at}.startLine: deve estar no mesmo trecho do diff que line`);
      }
    }
  }
  for (const [index, finding] of (review?.generalFindings ?? []).entries()) {
    checkFinding(finding, `generalFindings[${index}]`);
  }
  return errors;
}

/** Um issue ou qualquer comentário blocking reprova; do contrário, aprova. Nunca COMMENT. */
export function decideEvent(review) {
  const blocks = [...review.comments, ...review.generalFindings].some(
    (finding) => finding.label === "issue" || finding.blocking,
  );
  return blocks ? "REQUEST_CHANGES" : "APPROVE";
}

export function renderComment(finding) {
  const decorations = [finding.area];
  if (finding.blocking) decorations.unshift("blocking");
  else if (!NEVER_BLOCKING.has(finding.label)) decorations.unshift("non-blocking");

  const title = `**${finding.label} (${decorations.join(", ")}):** ${finding.subject.trim()}`;
  return isText(finding.discussion) ? `${title}\n\n${finding.discussion.trim()}` : title;
}

const marker = (sha) => `<!-- code-reviewr:${sha} -->`;

export function renderBody(review, headSha) {
  const all = [...review.comments, ...review.generalFindings];
  const blocking = all.filter((finding) => finding.label === "issue" || finding.blocking).length;
  const cell = (text) => text.trim().replace(/\s*\n\s*/g, " ").replaceAll("|", "\\|");
  const parts = [
    `## ${blocking > 0 ? "Mudanças solicitadas" : "Aprovado"}`,
    review.summary.trim(),
    `**Comentários:** ${all.length}, sendo ${blocking} bloqueante(s).`,
  ];

  if (review.generalFindings.length > 0) {
    parts.push("### Pontos fora das linhas alteradas");
    parts.push(...review.generalFindings.map(renderComment));
  }
  parts.push(
    "### O que foi verificado",
    [
      "| Área | Resultado |",
      "| --- | --- |",
      ...Object.keys(AREAS)
        .filter((area) => isText(review.coverage[area]))
        .map((area) => `| ${AREAS[area]} | ${cell(review.coverage[area])} |`),
    ].join("\n"),
    `Revisão por leitura do código no commit ${headSha.slice(0, 7)}, feita com o Claude Code. Os testes não foram executados.`,
    marker(headSha),
  );
  return parts.join("\n\n");
}

export function buildPayload(review, headSha) {
  return {
    commit_id: headSha,
    event: decideEvent(review),
    body: renderBody(review, headSha),
    comments: review.comments.map((comment) => {
      const side = comment.side ?? "RIGHT";
      return {
        path: comment.path,
        line: comment.line,
        side,
        ...(comment.startLine === undefined
          ? {}
          : { start_line: comment.startLine, start_side: side }),
        body: renderComment(comment),
      };
    }),
  };
}

// --- GitHub e Git ---------------------------------------------------------

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"],
    ...options,
  });
}

function ghApi(endpoint, { body, env, all } = {}) {
  const args = ["api", endpoint];
  if (all) args.push("--paginate", "--slurp");
  if (body) args.push("--method", "POST", "--input", "-");
  const output = JSON.parse(
    run("gh", args, {
      input: body ? JSON.stringify(body) : undefined,
      env: { ...process.env, ...env },
    }),
  );
  return all ? output.flat() : output;
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const writeJson = (file, data) => fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);

function prepare(url) {
  const { owner, repo, number } = parsePrUrl(url);
  const api = `repos/${owner}/${repo}/pulls/${number}`;
  const pr = ghApi(api);
  if (pr.state !== "open") throw new Error(`O PR #${number} não está aberto; nada a revisar.`);

  const viewer = ghApi("user").login;
  const files = ghApi(`${api}/files?per_page=100`, { all: true });
  const comments = ghApi(`${api}/comments?per_page=100`, { all: true });
  const reviews = ghApi(`${api}/reviews?per_page=100`, { all: true });

  const root = run("git", ["rev-parse", "--show-toplevel"]).trim();
  const headSha = pr.head.sha;
  const runDir = path.join(
    root,
    ".orchestration",
    `review-${owner}-${repo}-${number}-${headSha.slice(0, 7)}`,
  );
  const checkout = path.join(runDir, "checkout");
  const slug = `${owner}/${repo}`.toLowerCase();
  const remote = run("git", ["remote", "-v"], { cwd: root })
    .split("\n")
    .map((line) => /^(\S+)\s+\S*github\.com[:/](\S+?)(?:\.git)?\s+\(fetch\)$/.exec(line))
    .find((match) => match?.[2].toLowerCase() === slug)?.[1];

  // Hooks desligados: o código do PR só é lido, nunca executado.
  const noHooks = ["-c", "core.hooksPath=/dev/null"];
  const refs = [`refs/pull/${number}/head`, `refs/heads/${pr.base.ref}`];
  fs.mkdirSync(runDir, { recursive: true });
  if (!fs.existsSync(checkout)) {
    if (remote) {
      run("git", ["fetch", "--no-tags", remote, ...refs], { cwd: root });
      run("git", [...noHooks, "worktree", "add", "--detach", checkout, headSha], { cwd: root });
    } else {
      run("gh", ["repo", "clone", `${owner}/${repo}`, checkout, "--", "--no-checkout"]);
      run("git", ["fetch", "--no-tags", "origin", ...refs], { cwd: checkout });
      run("git", [...noHooks, "checkout", "--detach", headSha], { cwd: checkout });
    }
  }
  const mergeBase = run("git", ["merge-base", pr.base.sha, headSha], { cwd: checkout }).trim();
  fs.writeFileSync(
    path.join(runDir, "diff.patch"),
    run("git", ["diff", "--no-ext-diff", "--no-textconv", mergeBase, headSha], { cwd: checkout }),
  );

  const context = {
    owner,
    repo,
    number,
    url: pr.html_url,
    title: pr.title,
    description: pr.body ?? "",
    author: pr.user.login,
    draft: pr.draft,
    baseRef: pr.base.ref,
    headSha,
    mergeBase,
    checkoutKind: remote ? "worktree" : "clone",
    files: files.map((file) => ({
      path: file.filename,
      previousPath: file.previous_filename,
      status: file.status,
      additions: file.additions,
      deletions: file.deletions,
      patch: file.patch ?? null,
    })),
    existingComments: comments.map((comment) => ({
      author: comment.user?.login,
      path: comment.path,
      line: comment.line ?? comment.original_line,
      body: comment.body,
    })),
    existingReviews: reviews
      .filter((review) => isText(review.body))
      .map((review) => ({ author: review.user?.login, state: review.state, body: review.body })),
  };
  writeJson(path.join(runDir, "context.json"), context);

  console.log(
    JSON.stringify(
      {
        runDir,
        pr: `${owner}/${repo}#${number}`,
        title: pr.title,
        author: pr.user.login,
        viewer,
        selfReview: viewer === pr.user.login,
        draft: pr.draft,
        files: files.length,
        additions: pr.additions,
        deletions: pr.deletions,
        headSha,
        alreadyReviewed: reviews.some((review) => review.body?.includes(marker(headSha))),
      },
      null,
      2,
    ),
  );
}

function publish(runDir, flags) {
  const context = readJson(path.join(runDir, "context.json"));
  const review = readJson(path.join(runDir, "review.json"));
  const errors = validateReview(review, context.files);
  if (errors.length > 0) {
    console.error(`review.json inválido:\n- ${errors.join("\n- ")}`);
    return 2;
  }

  const payload = buildPayload(review, context.headSha);
  writeJson(path.join(runDir, "payload.json"), payload);
  if (flags.dryRun) {
    console.log(`[dry-run] ${payload.event}, ${payload.comments.length} comentário(s) inline\n`);
    for (const comment of payload.comments) {
      console.log(`--- ${comment.path}:${comment.line} (${comment.side})\n${comment.body}\n`);
    }
    console.log(`--- comentário geral\n${payload.body}`);
    return 0;
  }

  const env = flags.as
    ? { GH_TOKEN: run("gh", ["auth", "token", "--user", flags.as]).trim() }
    : undefined;
  const viewer = ghApi("user", { env }).login;
  if (viewer === context.author) {
    console.error(
      `O GitHub não permite que @${viewer} aprove ou reprove o próprio PR. Nada foi publicado.`,
    );
    return 3;
  }

  const api = `repos/${context.owner}/${context.repo}/pulls/${context.number}`;
  const pr = ghApi(api, { env });
  if (pr.state !== "open") throw new Error("O PR foi fechado durante a revisão. Nada publicado.");
  if (pr.head.sha !== context.headSha) {
    throw new Error("O PR recebeu commits novos durante a revisão. Nada publicado; revise de novo.");
  }
  const reviews = ghApi(`${api}/reviews?per_page=100`, { env, all: true });
  if (!flags.again && reviews.some((item) => item.body?.includes(marker(context.headSha)))) {
    throw new Error("Este commit já foi revisado. Use --again para publicar outra revisão.");
  }

  // Uma única chamada: comentários, texto geral e veredito entram juntos ou nada entra.
  const created = ghApi(`${api}/reviews`, { env, body: payload });
  console.log(
    JSON.stringify(
      {
        state: created.state,
        url: created.html_url,
        reviewer: viewer,
        inlineComments: payload.comments.length,
      },
      null,
      2,
    ),
  );
  return 0;
}

function cleanup(runDir) {
  const { checkoutKind } = readJson(path.join(runDir, "context.json"));
  const checkout = path.join(runDir, "checkout");
  if (!fs.existsSync(checkout)) return;
  if (checkoutKind === "worktree") {
    // Sem --force: se o Git recusar, alguém alterou o checkout e vale investigar.
    run("git", ["worktree", "remove", checkout]);
  } else {
    fs.rmSync(checkout, { recursive: true, force: true });
  }
  console.log(`Checkout removido. Arquivos da revisão mantidos em ${runDir}`);
}

function main([command, target, ...rest]) {
  if (!target || !["prepare", "publish", "cleanup"].includes(command)) {
    throw new Error("Uso: review.mjs prepare <url> | publish <run-dir> [opções] | cleanup <run-dir>");
  }
  if (command === "prepare") return prepare(target);
  if (command === "cleanup") return cleanup(path.resolve(target));

  const flags = {};
  for (let index = 0; index < rest.length; index += 1) {
    if (rest[index] === "--dry-run") flags.dryRun = true;
    else if (rest[index] === "--again") flags.again = true;
    else if (rest[index] === "--as" && rest[index + 1]) flags.as = rest[++index];
    else throw new Error(`Opção inválida: ${rest[index]}`);
  }
  return publish(path.resolve(target), flags);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2)) ?? 0;
  } catch (error) {
    console.error(error.stderr?.toString().trim() || error.message);
    process.exitCode = 1;
  }
}
