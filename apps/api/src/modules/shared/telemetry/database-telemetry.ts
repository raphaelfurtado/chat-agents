import { subscribe, unsubscribe } from "node:diagnostics_channel";
import {
  type Attributes,
  metrics,
  type Span,
  SpanKind,
  SpanStatusCode,
  trace,
} from "@opentelemetry/api";

const INSTRUMENTATION_SCOPE = "chat-agents-api";

/** Bucket bounds, in seconds, that the OpenTelemetry conventions recommend for database calls. */
const DURATION_BUCKETS = [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5, 10];

const OPERATION = /^\s*(select|insert|update|delete|begin|commit|rollback)\b/i;
const TABLE = /\b(?:from|into|update)\s+(?:"?\w+"?\.)?"?(\w+)"?/i;

/** The fields used from the messages that postgres.js publishes (see "Tracing" in its README). */
type QueryMessage = {
  query: string | null;
  database: string;
  queued: number;
  complete: number | null;
  count?: number | null;
  error?: unknown;
};
type ConnectMessage = { error?: unknown };
type TransactionMessage = { outcome: string | null };
type PoolMessage = { stats: PoolStats };
type PoolStats = { connections: number; waiting: number };

/** SQLSTATE or Node.js error code. Never the message, which can quote the values of a row. */
function errorType(error: unknown): string {
  const { code, name } = error as { code?: unknown; name?: unknown };
  return typeof code === "string" ? code : typeof name === "string" ? name : "unknown";
}

function describeQuery(query: string | null): { operation: string; table: string | undefined } {
  return {
    operation: OPERATION.exec(query ?? "")?.[1]?.toUpperCase() ?? "OTHER",
    table: TABLE.exec(query ?? "")?.[1],
  };
}

/**
 * Emits a span and a duration sample for every query, plus connection and pool metrics, from the
 * diagnostics channels that postgres.js publishes on. Spans carry the parameterised SQL (`$1`),
 * never the values.
 *
 * Call it after the global providers are registered.
 *
 * @returns a function that stops listening.
 */
export function startDatabaseTelemetry(): () => void {
  const tracer = trace.getTracer(INSTRUMENTATION_SCOPE);
  const meter = metrics.getMeter(INSTRUMENTATION_SCOPE);
  const spans = new WeakMap<object, Span>();
  const connectStarts = new WeakMap<object, number>();
  let pool: PoolStats | undefined;
  /** Queries and transactions that have not settled yet. */
  let unsettled = 0;

  const queryDuration = meter.createHistogram("db.client.operation.duration", {
    description: "Duration of database queries, including the wait for a connection.",
    unit: "s",
    advice: { explicitBucketBoundaries: DURATION_BUCKETS },
  });
  const connectDuration = meter.createHistogram("db.client.connection.create_time", {
    description: "Time to open a database connection, by error type when it fails.",
    unit: "s",
    advice: { explicitBucketBoundaries: DURATION_BUCKETS },
  });
  const activeQueries = meter.createUpDownCounter("db.client.operation.active", {
    description: "Database queries in progress.",
    unit: "{operation}",
  });
  const transactions = meter.createCounter("db.client.transactions", {
    description: "Database transactions by outcome.",
    unit: "{transaction}",
  });

  meter
    .createObservableGauge("db.client.connection.count", {
      description: "Open database connections.",
      unit: "{connection}",
    })
    .addCallback((result) => {
      if (pool) {
        result.observe(pool.connections);
      }
    });
  meter
    .createObservableGauge("db.client.connection.pending_requests", {
      description: "Queries waiting for a free database connection.",
      unit: "{request}",
    })
    .addCallback((result) => {
      if (pool) {
        // The driver reports no pool event when it rejects the queue because the database is down,
        // so the last count would stay forever; with nothing unsettled, nothing can be waiting.
        result.observe(unsettled === 0 ? 0 : pool.waiting);
      }
    });

  const listeners: Record<string, (message: unknown) => void> = {
    "tracing:postgres:query:start": (message) => {
      const { query, database } = message as QueryMessage;
      const { operation, table } = describeQuery(query);

      unsettled += 1;
      activeQueries.add(1);
      spans.set(
        message as object,
        tracer.startSpan(table ? `${operation} ${table}` : operation, {
          kind: SpanKind.CLIENT,
          attributes: {
            "db.system.name": "postgresql",
            "db.namespace": database,
            "db.operation.name": operation,
            "db.collection.name": table,
            "db.query.text": query ?? undefined,
          },
        }),
      );
    },
    "tracing:postgres:query:asyncEnd": (message) => {
      const { query, queued, complete, count, error } = message as QueryMessage;
      const { operation, table } = describeQuery(query);
      const span = spans.get(message as object);
      const attributes: Attributes = {
        "db.system.name": "postgresql",
        "db.operation.name": operation,
        "db.collection.name": table,
      };

      if (error) {
        attributes["error.type"] = errorType(error);
        span?.setAttribute("error.type", errorType(error));
        span?.setStatus({ code: SpanStatusCode.ERROR, message: errorType(error) });
      } else if (typeof count === "number") {
        span?.setAttribute("db.response.returned_rows", count);
      }

      span?.end();
      unsettled -= 1;
      activeQueries.add(-1);
      queryDuration.record(((complete ?? performance.now()) - queued) / 1_000, attributes);
    },
    "tracing:postgres:connect:start": (message) => {
      connectStarts.set(message as object, performance.now());
    },
    "tracing:postgres:connect:asyncEnd": (message) => {
      const { error } = message as ConnectMessage;
      const startedAt = connectStarts.get(message as object);

      if (startedAt !== undefined) {
        connectDuration.record(
          (performance.now() - startedAt) / 1_000,
          error ? { "error.type": errorType(error) } : {},
        );
      }
    },
    "tracing:postgres:transaction:start": () => {
      unsettled += 1;
    },
    "tracing:postgres:transaction:asyncEnd": (message) => {
      unsettled -= 1;
      // No outcome: the transaction never got a connection, or lost it before finishing.
      transactions.add(1, { outcome: (message as TransactionMessage).outcome ?? "error" });
    },
    "postgres:pool": (message) => {
      pool = (message as PoolMessage).stats;
    },
  };

  for (const [channel, listener] of Object.entries(listeners)) {
    subscribe(channel, listener);
  }

  return () => {
    for (const [channel, listener] of Object.entries(listeners)) {
      unsubscribe(channel, listener);
    }
  };
}
