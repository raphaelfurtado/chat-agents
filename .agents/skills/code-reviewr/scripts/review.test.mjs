// node --test .claude/skills/code-reviewr/scripts/review.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildPayload,
  commentableLines,
  decideEvent,
  parsePrUrl,
  renderComment,
  REQUIRED_AREAS,
  validateReview,
} from "./review.mjs";

const patch = "@@ -1,3 +1,4 @@\n a\n-b\n+B\n+C\n d\n@@ -20,2 +21,2 @@ fn\n x\n-y\n+Y\n\\ No newline at end of file";
const files = [
  { path: "a.ts", patch },
  { path: "big.bin", patch: null },
];
const finding = (extra = {}) => ({
  label: "suggestion",
  blocking: false,
  area: "readability",
  subject: "Renomeie",
  discussion: "Porque sim.",
  ...extra,
});
const inline = (extra) => finding({ path: "a.ts", line: 2, ...extra });
const review = (comments = [], generalFindings = []) => ({
  summary: "Resumo",
  coverage: Object.fromEntries(Object.keys(REQUIRED_AREAS).map((area) => [area, "ok"])),
  comments,
  generalFindings,
});

test("parsePrUrl aceita sub-páginas e rejeita o resto", () => {
  const expected = { owner: "o", repo: "r.js", number: 12 };
  assert.deepEqual(parsePrUrl("https://github.com/o/r.js/pull/12"), expected);
  assert.deepEqual(parsePrUrl("https://github.com/o/r.js/pull/12/files?w=1#x"), expected);
  for (const bad of [undefined, "12", "https://github.com/o/r/issues/1", "https://evil.com/o/r/pull/1"]) {
    assert.throws(() => parsePrUrl(bad), /inválido/);
  }
});

test("commentableLines numera os dois lados", () => {
  const { LEFT, RIGHT } = commentableLines(patch);
  assert.deepEqual([...RIGHT.keys()], [1, 2, 3, 4, 21, 22]);
  assert.deepEqual([...LEFT.keys()], [1, 2, 3, 20, 21]);
});

test("issue ou blocking reprova; o resto aprova", () => {
  assert.equal(decideEvent(review()), "APPROVE");
  assert.equal(decideEvent(review([inline(), inline({ label: "question" })])), "APPROVE");
  assert.equal(decideEvent(review([inline({ label: "issue", blocking: true })])), "REQUEST_CHANGES");
  assert.equal(decideEvent(review([inline({ label: "todo", blocking: true })])), "REQUEST_CHANGES");
  assert.equal(
    decideEvent(review([], [finding({ label: "issue", blocking: true })])),
    "REQUEST_CHANGES",
  );
});

test("validateReview aponta posição, rótulo e cobertura inválidos", () => {
  assert.deepEqual(validateReview(review([inline(), inline({ line: 3, startLine: 1 })]), files), []);
  const invalid = [
    [inline({ line: 10 }), /não está no diff/],
    [inline({ path: "big.bin", line: 1 }), /não está no diff/],
    [inline({ path: "x.ts" }), /não está no PR/],
    [inline({ line: 21, startLine: 2 }), /mesmo trecho/],
    [inline({ label: "issue" }), /issue sempre bloqueia/],
    [inline({ label: "nitpick", blocking: true }), /nunca bloqueia/],
    [inline({ label: "bug" }), /label/],
    [inline({ area: "toString" }), /area/],
    [inline({ blocking: true, discussion: "" }), /discussion/],
  ];
  for (const [comment, expected] of invalid) {
    assert.match(validateReview(review([comment]), files).join("\n"), expected);
  }
  const incomplete = review();
  delete incomplete.coverage.i18n;
  assert.match(validateReview(incomplete, files).join("\n"), /coverage\.i18n/);
  assert.ok(validateReview(null, files).length > 0);
});

test("renderComment segue Conventional Comments", () => {
  assert.equal(
    renderComment(finding({ label: "issue", blocking: true, area: "functionality" })),
    "**issue (blocking, functionality):** Renomeie\n\nPorque sim.",
  );
  assert.match(renderComment(finding()), /^\*\*suggestion \(non-blocking, readability\):\*\*/);
  assert.match(renderComment(finding({ label: "praise" })), /^\*\*praise \(readability\):\*\*/);
});

test("buildPayload envia commit, veredito, intervalo e comentário geral", () => {
  const payload = buildPayload(review([inline({ line: 3, startLine: 2 })]), "abcdef1234");
  assert.equal(payload.commit_id, "abcdef1234");
  assert.equal(payload.event, "APPROVE");
  assert.equal(payload.comments[0].start_line, 2);
  assert.match(payload.body, /## Aprovado/);
  for (const name of Object.values(REQUIRED_AREAS)) assert.ok(payload.body.includes(`| ${name} |`));
});
