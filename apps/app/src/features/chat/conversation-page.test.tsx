import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  answer,
  callsTo,
  conversation,
  FakeEventSource,
  mockChatApi,
  source,
} from "@/test/chat-fixtures";
import { jsonResponse } from "@/test/json-response";
import { renderRoute } from "@/test/render-route";
import type { Conversation } from "./chat-api";

const CHAT = "/api/v1/chats/chat-1";
const streaming = answer({ status: "streaming", text: "" });

function open(current: Conversation, replies: Parameters<typeof mockChatApi>[0] = {}) {
  const api = mockChatApi({ [`GET ${CHAT}`]: () => jsonResponse(200, current), ...replies });
  renderRoute("/app/chats/chat-1");
  return api;
}

const send = (type: string, data: unknown) => act(() => FakeEventSource.last?.send(type, data));

describe("Conversation page", () => {
  beforeEach(() => {
    FakeEventSource.last = null;
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal("scrollTo", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("offers to copy an answer only after it ends", async () => {
    open(conversation(streaming));
    await screen.findByText("Reading your question…");
    send("delta", { text: "About nine" });
    expect(screen.queryByRole("button", { name: "Copy answer" })).not.toBeInTheDocument();

    send("done", { answer: answer() });
    expect(await screen.findByRole("button", { name: "Copy answer" })).toBeInTheDocument();
  });

  it("shows the answer while it is written and announces only its start and end", async () => {
    open(conversation(streaming));

    expect(await screen.findByText("Reading your question…")).toBeInTheDocument();
    expect(screen.getByText("CFO is answering")).toBeInTheDocument();
    send("snapshot", { answer: { ...streaming, text: "About " }, pendingMedia: null });
    send("delta", { text: "nine" });
    expect(await screen.findByText("About nine")).toBeInTheDocument();
    expect(screen.getByText("CFO is answering")).toBeInTheDocument();

    send("done", {
      answer: answer({
        text: "About nine months [1].",
        citations: [
          {
            number: 1,
            sourceId: "s",
            sourceName: "report.pdf",
            page: 3,
            startSeconds: null,
            removed: false,
          },
        ],
      }),
    });

    expect(await screen.findByText("About nine months [1].")).toBeInTheDocument();
    expect(screen.getByLabelText("Sources of this answer")).toHaveTextContent("report.pdf, page 3");
    expect(screen.getByText("CFO finished answering")).toBeInTheDocument();
    expect(FakeEventSource.last?.readyState).toBe(FakeEventSource.CLOSED);
  });

  it("stops an answer and keeps the partial text", async () => {
    const api = open(conversation(streaming), {
      [`POST ${CHAT}/stop`]: () =>
        jsonResponse(200, conversation(answer({ status: "interrupted", text: "About ni" }))),
    });

    fireEvent.click(await screen.findByRole("button", { name: "Stop answer" }));

    expect(await screen.findByText("This answer was stopped before the end.")).toBeInTheDocument();
    expect(screen.getByText("About ni")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeInTheDocument();
    expect(callsTo(api, "POST", `${CHAT}/stop`)).toHaveLength(1);
  });

  it("explains a failure and tries again without repeating the question", async () => {
    const api = open(
      conversation(answer({ status: "failed", text: "", failure: "provider_failed" })),
      {
        [`POST ${CHAT}/retry`]: () => jsonResponse(200, conversation(streaming)),
      },
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("The answer didn't arrive");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Reading your question…")).toBeInTheDocument();
    expect(screen.getAllByText(/^How long is our runway/)).toHaveLength(1);
    expect(callsTo(api, "POST", `${CHAT}/retry`)).toHaveLength(1);
  });

  it.each([
    ["refused", "declined to answer"],
    ["provider_not_configured", "isn't configured"],
  ] as const)("tells the person when the provider ends with %s", async (failure, text) => {
    open(conversation(answer({ status: "failed", text: "", failure })));

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it("shows generated media with its description and a download", async () => {
    open(
      conversation(
        answer({
          media: [
            { id: "media-123456", kind: "image", mimeType: "image/png", altText: "A red bus" },
          ],
        }),
      ),
    );

    expect(await screen.findByRole("img", { name: "A red bus" })).toHaveAttribute(
      "src",
      "/api/v1/media/media-123456",
    );
    expect(screen.getByRole("link", { name: "Download image" })).toHaveAttribute(
      "download",
      "image-media-12.png",
    );
  });

  it("marks the citation of a deleted source", async () => {
    open(
      conversation(
        answer({
          citations: [
            {
              number: 1,
              sourceId: "s",
              sourceName: "call.mp3",
              page: null,
              startSeconds: 65,
              removed: true,
            },
          ],
        }),
      ),
    );

    expect(await screen.findByLabelText("Sources of this answer")).toHaveTextContent(
      "call.mp3, at 1:05 (source removed)",
    );
  });

  it("keeps the expert and the sources of the conversation for the next message", async () => {
    const api = open(conversation(answer(), { sourceIds: ["source-1"] }), {
      "GET /api/v1/sources": () => jsonResponse(200, [source()]),
      [`POST ${CHAT}/messages`]: () => jsonResponse(201, conversation(streaming)),
    });

    expect(await screen.findByText("Using only this source")).toBeInTheDocument();
    expect(screen.getByLabelText("Expert")).toHaveValue("cfo");
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "And next year?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() =>
      expect(callsTo(api, "POST", `${CHAT}/messages`)).toEqual([
        { expertId: "cfo", text: "And next year?", sourceIds: ["source-1"] },
      ]),
    );
  });

  it("shows the not found page for a conversation of someone else", async () => {
    mockChatApi({ [`GET ${CHAT}`]: () => jsonResponse(404, {}) });
    renderRoute("/app/chats/chat-1");

    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });
});
