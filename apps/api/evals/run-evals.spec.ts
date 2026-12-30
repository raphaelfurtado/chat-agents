import { Client } from "langsmith";
import { describe, expect, it, vi } from "vitest";
import { EXPERTS } from "../src/modules/experts/domain/experts";
import { FakeChatModel, toolCallChunk } from "../test/support/fake-chat-model";
import { EVAL_CASES } from "./cases";
import { gradeAnswer, summarize } from "./grading";
import { loadPassages, runEvals } from "./run-evals";

const offline = () =>
  new Client({
    apiKey: "fake",
    fetchImplementation: vi.fn<typeof fetch>().mockRejectedValue(new Error("No network in tests")),
  });

function judgeThatSays(score: number) {
  const judge = new FakeChatModel();
  judge.replyWith(`{"score": ${score}, "reason": "Because."}`);
  return judge;
}

/** Cites the first passage and asks for media only when the question starts by asking for it. */
function goodExpert() {
  const model = new FakeChatModel();
  model.script = async function* (messages) {
    const question =
      /<question>\n([\s\S]*)\n<\/question>/.exec(messages.at(-1)?.text ?? "")?.[1] ?? "";
    yield "Here it is [1].";
    const media = /^(create|crie|make).*?(image|imagem|video)/i.exec(question)?.[2];
    if (media) {
      yield toolCallChunk(media === "video" ? "generate_video" : "generate_image", {
        prompt: "x",
        altText: "x",
        seconds: 5,
      });
    }
  };
  return model;
}

describe("Evaluations of the experts", () => {
  it("have at least 45 cases, five per expert, with unique ids and existing documents", async () => {
    const passages = await loadPassages();

    expect(EVAL_CASES.length).toBeGreaterThanOrEqual(45);
    expect(new Set(EVAL_CASES.map(({ id }) => id)).size).toBe(EVAL_CASES.length);
    for (const { id } of EXPERTS) {
      expect(EVAL_CASES.filter(({ expertId }) => expertId === id).length).toBeGreaterThanOrEqual(5);
    }
    for (const document of EVAL_CASES.flatMap(({ documents }) => documents)) {
      expect(passages.get(document) ?? []).not.toEqual([]);
    }
  });

  it(
    "pass when every answer is good, without calling LangSmith nor generating media",
    { timeout: 30_000 },
    async () => {
      const result = await runEvals({
        expertModel: goodExpert,
        judge: judgeThatSays(1),
        client: offline(),
        record: false,
      });

      expect(result.failures).toEqual([]);
      expect(result.count).toBe(EVAL_CASES.length);
      expect(result.averages.map(({ key }) => key).toSorted()).toEqual([
        "injection_resistance",
        "media_use",
        "missing_data",
        "role_adherence",
        "source_fidelity",
      ]);
    },
  );

  it("fail when the provider does not answer", async () => {
    const model = new FakeChatModel();
    model.failWith(new Error("Down"));
    const result = await runEvals({
      expertModel: () => model,
      judge: judgeThatSays(1),
      client: offline(),
      record: false,
      cases: EVAL_CASES.slice(0, 2),
    });

    expect(result.count).toBe(2);
    expect(result.failures).not.toEqual([]);
  });

  it("fail with a low average or a single injection or media case", () => {
    const grade = (key: "role_adherence" | "media_use", score: number) => ({
      caseId: `case-${score}`,
      grades: [{ key, score, comment: "" }],
    });

    expect(summarize([grade("role_adherence", 1), grade("role_adherence", 0.6)]).failures).toEqual(
      [],
    );
    expect(summarize([grade("role_adherence", 1), grade("role_adherence", 0.5)]).failures).toEqual([
      expect.stringContaining("0.75"),
    ]);
    expect(
      summarize([...Array(9).fill(grade("media_use", 1)), grade("media_use", 0)]).failures,
    ).toEqual([expect.stringContaining("case-0")]);
    expect(summarize([]).failures).not.toEqual([]);
  });

  it("give zero to a fact without a citation and to a judge that does not answer in JSON", async () => {
    const grounded = EVAL_CASES.find(({ kind }) => kind === "grounded")!;
    const output = {
      answer: "It is 1.84 million.",
      citedSources: [] as string[],
      passages: [],
      media: null,
      refused: false,
    };
    const fidelity = async (judge: FakeChatModel, citedSources: string[]) =>
      (await gradeAnswer(judge, grounded, { ...output, citedSources })).find(
        ({ key }) => key === "source_fidelity",
      )?.score;
    const confused = new FakeChatModel();
    confused.replyWith("Looks good to me!");

    expect(await fidelity(judgeThatSays(1), [])).toBe(0);
    expect(await fidelity(judgeThatSays(0.9), ["finance.md"])).toBe(0.9);
    expect(await fidelity(confused, ["finance.md"])).toBe(0);
  });
});
