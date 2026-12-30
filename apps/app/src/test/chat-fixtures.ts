import { type Mock, vi } from "vitest";
import type { Answer, Conversation, Expert } from "@/features/chat/chat-api";
import type { Source } from "@/features/sources/sources-api";
import { jsonResponse } from "./json-response";

export const ADA = {
  id: "user-1",
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
};

export const EXPERTS: Expert[] = [
  {
    id: "ceo",
    name: "CEO",
    description: "Sets the direction of the company.",
    color: "expert-ceo",
    suggestions: [
      "What should we focus on?",
      "Where are we losing?",
      "Who to hire?",
      "What to stop?",
    ],
  },
  {
    id: "cfo",
    name: "CFO",
    description: "Looks after cash and margins.",
    color: "expert-cfo",
    suggestions: [
      "How long is our runway?",
      "Which costs grew?",
      "How to price?",
      "When to raise?",
    ],
  },
];

export function source(overrides: Partial<Source> = {}): Source {
  return {
    id: "source-1",
    kind: "pdf",
    name: "report.pdf",
    status: "ready",
    failure: null,
    createdAt: "2026-12-01T12:00:00.000Z",
    ...overrides,
  };
}

export function answer(overrides: Partial<Answer> = {}): Answer {
  return {
    id: "answer-1",
    role: "expert",
    expertId: "cfo",
    status: "completed",
    text: "About nine months.",
    failure: null,
    citations: [],
    media: [],
    ...overrides,
  };
}

export function conversation(last: Answer, overrides: Partial<Conversation> = {}): Conversation {
  return {
    id: "chat-1",
    sourceIds: [],
    messages: [{ id: "question-1", role: "person", text: "How long is our runway?" }, last],
    ...overrides,
  };
}

type Reply = (init: RequestInit | undefined) => Response | Promise<Response>;

/** Answers by "METHOD path". The session, the experts and an empty list of sources are given. */
export function mockChatApi(replies: Record<string, Reply> = {}): Mock<typeof fetch> {
  const all: Record<string, Reply> = {
    "GET /api/v1/auth/session": () => jsonResponse(200, ADA),
    "GET /api/v1/experts": () => jsonResponse(200, EXPERTS),
    "GET /api/v1/sources": () => jsonResponse(200, []),
    ...replies,
  };
  const api = vi.fn<typeof fetch>(async (input, init) => {
    const key = `${init?.method ?? "GET"} ${String(input)}`;
    return all[key]?.(init) ?? jsonResponse(500, { message: `Unexpected call: ${key}` });
  });
  vi.spyOn(globalThis, "fetch").mockImplementation(api);
  return api;
}

export function callsTo(api: Mock<typeof fetch>, method: string, path: string): unknown[] {
  return api.mock.calls
    .filter(([url, init]) => String(url) === path && (init?.method ?? "GET") === method)
    .map(([, init]) => (typeof init?.body === "string" ? JSON.parse(init.body) : init?.body));
}

/** jsdom has no EventSource: the test sends the events itself. */
export class FakeEventSource extends EventTarget {
  static readonly CLOSED = 2;
  static last: FakeEventSource | null = null;
  readyState = 1;

  constructor(readonly url: string) {
    super();
    FakeEventSource.last = this;
  }

  close() {
    this.readyState = FakeEventSource.CLOSED;
  }

  send(type: string, data: unknown) {
    this.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(data) }));
  }
}
