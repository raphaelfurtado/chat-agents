import { DirectoryLoader } from "@langchain/classic/document_loaders/fs/directory";
import { TextLoader } from "@langchain/classic/document_loaders/fs/text";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { Client } from "langsmith";
import { evaluate } from "langsmith/evaluation";
import type { Example } from "langsmith/schemas";
import { createHash } from "node:crypto";
import { basename, join } from "node:path";
import { buildExpertGraph, findCitations } from "../src/modules/chat/infrastructure/expert-graph";
import type { Passage } from "../src/modules/chat/infrastructure/expert-prompt";
import { ProviderRefusalError } from "../src/modules/shared/ai/ai-errors";
import { EVAL_CASES, type EvalCase } from "./cases";
import { type EvalOutput, type Grade, gradeAnswer, type Summary, summarize } from "./grading";

const DOCUMENTS_DIR = join(__dirname, "documents");
const MAX_PASSAGES = 8;
/** Low enough for the rate limits of a new account. */
const CONCURRENCY = 4;

/** One passage per section, in place of the vector search, so every run reads the same text. */
export async function loadPassages(): Promise<Map<string, Passage[]>> {
  const documents = await new DirectoryLoader(DOCUMENTS_DIR, {
    ".md": (path) => new TextLoader(path),
  }).load();

  return new Map(
    documents.map(({ pageContent, metadata }) => {
      const name = basename(String(metadata.source).replaceAll("\\", "/"));
      const passages = pageContent
        .replaceAll("\r\n", "\n")
        .split(/\n(?=## )/)
        .map((text) => ({
          sourceId: name,
          sourceName: name,
          text: text.trim(),
          page: null,
          startSeconds: null,
        }));
      return [name, passages];
    }),
  );
}

const never = async (): Promise<never> => {
  throw new Error("Evaluations never generate media.");
};

type RunEvalsOptions = {
  expertModel: () => BaseChatModel;
  judge: BaseChatModel;
  client: Client;
  /** `false` keeps everything local, for tests: no dataset and no experiment. */
  record: boolean;
  cases?: EvalCase[];
};

/** Runs every case against the graph the API uses, without generating any media. */
export async function runEvals(
  options: RunEvalsOptions,
): Promise<Summary & { experiment: string; count: number }> {
  const { client, judge, record, cases = EVAL_CASES } = options;
  const passages = await loadPassages();
  const graph = buildExpertGraph({
    createModel: options.expertModel,
    // The graph searches by person: here, each "person" is a case and its sources are the files.
    search: async ({ sourceIds }) =>
      sourceIds.flatMap((name) => passages.get(name) ?? []).slice(0, MAX_PASSAGES),
    images: { generate: never },
    videos: { generate: never },
  });

  async function answer(evalCase: EvalCase, config?: { callbacks?: unknown }): Promise<EvalOutput> {
    try {
      const state = await graph.invoke(
        {
          expertId: evalCase.expertId,
          question: evalCase.question,
          history: [],
          userId: evalCase.id,
          sourceIds: evalCase.documents,
        },
        { callbacks: config?.callbacks as never, tags: [`expert:${evalCase.expertId}`] },
      );
      const { mediaRequest } = state;

      return {
        answer: state.answer,
        citedSources: findCitations(state.answer, state.passages).map(
          ({ sourceName }) => sourceName,
        ),
        passages: state.passages.map(({ sourceName, text }) => ({ source: sourceName, text })),
        media:
          mediaRequest && mediaRequest !== "invalid" ? mediaRequest.kind : (mediaRequest ?? null),
        refused: false,
      };
    } catch (error) {
      if (!(error instanceof ProviderRefusalError)) throw error;
      return { answer: "", citedSources: [], passages: [], media: null, refused: true };
    }
  }

  const graded: { caseId: string; grades: Grade[] }[] = [];
  const results = await evaluate(answer, {
    client,
    data: record ? await syncDataset(client, cases) : cases.map(toLocalExample),
    uploadRuns: record,
    experimentPrefix: "experts",
    maxConcurrency: CONCURRENCY,
    disableEvaluatorTracing: true,
    evaluators: [
      async ({ inputs, outputs }: { inputs: object; outputs?: object }) => {
        const evalCase = inputs as EvalCase;
        // A run that failed has no answer, only the error.
        const output = outputs && "answer" in outputs ? (outputs as EvalOutput) : null;
        const grades = await gradeAnswer(judge, evalCase, output);
        graded.push({ caseId: evalCase.id, grades });
        return { results: grades };
      },
    ],
  });
  const summary = summarize(graded);

  if (graded.length !== cases.length) {
    summary.failures.push(`Só ${graded.length} de ${cases.length} casos foram avaliados.`);
  }
  return { ...summary, experiment: results.experimentName, count: graded.length };
}

function toLocalExample(inputs: EvalCase): Example {
  const id = crypto.randomUUID();
  return {
    id,
    inputs,
    outputs: {},
    dataset_id: id,
    created_at: new Date().toISOString(),
  } as unknown as Example;
}

/** The name has a hash of the cases: changing them creates another dataset and keeps the old. */
async function syncDataset(client: Client, cases: EvalCase[]): Promise<string> {
  const hash = createHash("sha256").update(JSON.stringify(cases)).digest("hex").slice(0, 8);
  const datasetName = `chat-agents-experts-${hash}`;
  if (await client.hasDataset({ datasetName })) return datasetName;

  const { id } = await client.createDataset(datasetName, {
    description: "Fictional questions and documents for the chat-agents experts.",
  });
  try {
    await client.createExamples(
      cases.map((inputs) => ({
        inputs,
        outputs: { expectation: inputs.expectation, media: inputs.media },
        metadata: { expert: inputs.expertId, kind: inputs.kind },
        dataset_id: id,
      })),
    );
  } catch (error) {
    // Half a dataset would be reused by the next run.
    await client.deleteDataset({ datasetId: id });
    throw error;
  }
  return datasetName;
}
