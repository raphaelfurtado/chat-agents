import { LangChainTracer } from "@langchain/core/tracers/tracer_langchain";
import { Client } from "langsmith";

type TracingSettings = { apiKey: string; projectName: string; endpoint: string | undefined };

function resolveTracing(env: NodeJS.ProcessEnv): TracingSettings | null {
  const apiKey = env.LANGSMITH_API_KEY?.trim();

  if (env.LANGSMITH_TRACING?.trim().toLowerCase() !== "true" || !apiKey) {
    return null;
  }

  return {
    apiKey,
    projectName: env.LANGSMITH_PROJECT?.trim() || "chat-agents",
    endpoint: env.LANGSMITH_ENDPOINT?.trim() || undefined,
  };
}

/**
 * Creates the LangSmith tracer of the expert graph, or `undefined` when tracing is off or has no
 * key. It then turns off the implicit tracing the LangChain libraries read from the environment:
 * otherwise reading a source would also send the person's images to LangSmith.
 */
export function createTracer(
  env: NodeJS.ProcessEnv = process.env,
  fetchImplementation?: typeof fetch,
): LangChainTracer | undefined {
  const settings = resolveTracing(env);
  env.LANGSMITH_TRACING = "false";
  env.LANGSMITH_TRACING_V2 = "false";
  env.LANGCHAIN_TRACING_V2 = "false";

  if (!settings) {
    return undefined;
  }

  return new LangChainTracer({
    projectName: settings.projectName,
    client: new Client({
      apiKey: settings.apiKey,
      ...(settings.endpoint ? { apiUrl: settings.endpoint } : {}),
      ...(fetchImplementation ? { fetchImplementation } : {}),
    }),
  });
}
