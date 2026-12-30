import { fireEvent, screen, waitFor } from "@testing-library/react";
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

const started = () => jsonResponse(201, conversation(answer()));

describe("New chat page", () => {
  beforeEach(() => {
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal("scrollTo", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("lets the person choose the expert by the chair, in step with the bar", async () => {
    mockChatApi();
    renderRoute("/app");
    fireEvent.click(await screen.findByRole("radio", { name: "CFO" }));

    expect(await screen.findByText("Looks after cash and margins.")).toBeInTheDocument();
    expect(screen.getByLabelText("Expert")).toHaveValue("cfo");

    fireEvent.change(screen.getByLabelText("Expert"), { target: { value: "ceo" } });
    expect(await screen.findByRole("radio", { name: "CEO" })).toBeChecked();
  });

  it("introduces the chosen expert and changes the suggestions with it", async () => {
    mockChatApi();
    renderRoute("/app");

    expect(await screen.findByText("Sets the direction of the company.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Expert"), { target: { value: "cfo" } });

    expect(await screen.findByText("Looks after cash and margins.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "How long is our runway?" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Who to hire?" })).not.toBeInTheDocument();
  });

  it("sends a suggestion once, even with a double click, and opens the conversation", async () => {
    const api = mockChatApi({
      "POST /api/v1/chats": started,
      "GET /api/v1/chats/chat-1": () => jsonResponse(200, conversation(answer())),
    });
    const { router } = renderRoute("/app?expert=cfo");

    const suggestion = await screen.findByRole("button", { name: "How long is our runway?" });
    fireEvent.click(suggestion);
    fireEvent.click(suggestion);

    expect(await screen.findByText("About nine months.")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app/chats/chat-1");
    expect(callsTo(api, "POST", "/api/v1/chats")).toEqual([
      { expertId: "cfo", text: "How long is our runway?", sourceIds: [] },
    ]);
  });

  it("sends with Enter but not with Shift+Enter nor while composing a word", async () => {
    const api = mockChatApi({
      "POST /api/v1/chats": started,
      "GET /api/v1/chats/chat-1": () => jsonResponse(200, conversation(answer())),
    });
    renderRoute("/app");
    const message = await screen.findByLabelText("Message");
    fireEvent.change(message, { target: { value: "  Hello  " } });

    fireEvent.keyDown(message, { key: "Enter", shiftKey: true });
    fireEvent.keyDown(message, { key: "Enter", isComposing: true });
    expect(callsTo(api, "POST", "/api/v1/chats")).toHaveLength(0);

    fireEvent.keyDown(message, { key: "Enter" });
    await waitFor(() =>
      expect(callsTo(api, "POST", "/api/v1/chats")).toEqual([
        { expertId: "ceo", text: "Hello", sourceIds: [] },
      ]),
    );
  });

  it("does not send an empty message or one over 10,000 characters", async () => {
    const api = mockChatApi({ "POST /api/v1/chats": started });
    renderRoute("/app");
    const message = await screen.findByLabelText("Message");

    for (const text of ["   ", "a".repeat(10_001)]) {
      fireEvent.change(message, { target: { value: text } });
      fireEvent.keyDown(message, { key: "Enter" });
      expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
    }

    expect(screen.getByText(/1 characters? over the limit/)).toBeInTheDocument();
    expect(callsTo(api, "POST", "/api/v1/chats")).toHaveLength(0);
  });

  it("keeps the text and explains when the message was not sent", async () => {
    mockChatApi({ "POST /api/v1/chats": () => jsonResponse(503, {}) });
    renderRoute("/app");
    const message = await screen.findByLabelText("Message");
    fireEvent.change(message, { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Your message wasn't sent");
    expect(message).toHaveValue("Hello");
  });

  it("still greets the person when the experts do not load", async () => {
    mockChatApi({ "GET /api/v1/experts": () => jsonResponse(500, {}) });
    renderRoute("/app");

    expect(await screen.findByRole("button", { name: "Reload experts" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Welcome, Ada");
  });

  it("attaches an uploaded file and waits for it before sending", async () => {
    let status: "processing" | "ready" = "processing";
    let added = false;
    const api = mockChatApi({
      "GET /api/v1/sources": () => jsonResponse(200, added ? [source({ status })] : []),
      "POST /api/v1/sources/files": () => {
        added = true;
        return jsonResponse(200, { source: source({ status }), reused: false });
      },
      "POST /api/v1/chats": started,
      "GET /api/v1/chats/chat-1": () => jsonResponse(200, conversation(answer())),
    });
    renderRoute("/app");
    fireEvent.change(await screen.findByLabelText("Message"), { target: { value: "Runway?" } });
    fireEvent.change(screen.getByLabelText("Add files"), {
      target: { files: [new File(["x"], "report.pdf")] },
    });

    expect(await screen.findByText("You can send when report.pdf is ready.")).toBeInTheDocument();
    expect(screen.getByText("Using only this source")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();

    status = "ready";
    await waitFor(
      () => expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled(),
      {
        timeout: 4_000,
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() =>
      expect(callsTo(api, "POST", "/api/v1/chats")).toEqual([
        { expertId: "ceo", text: "Runway?", sourceIds: ["source-1"] },
      ]),
    );
  });

  it("explains why a file was refused", async () => {
    mockChatApi({
      "POST /api/v1/sources/files": () =>
        jsonResponse(422, {
          code: "unsupported_type",
          message: "This type of file isn't accepted.",
        }),
    });
    renderRoute("/app");
    fireEvent.change(await screen.findByLabelText("Add files"), {
      target: { files: [new File(["x"], "setup.exe")] },
    });

    expect(
      await screen.findByText("setup.exe: This type of file isn't accepted."),
    ).toBeInTheDocument();
  });

  it("deletes a source only after confirming, and stops using it", async () => {
    let sources = [source()];
    const api = mockChatApi({
      "GET /api/v1/sources": () => jsonResponse(200, sources),
      "DELETE /api/v1/sources/source-1": () => {
        sources = [];
        return new Response(null, { status: 204 });
      },
    });
    renderRoute("/app");
    // The panel is a closed dialog here, so its content is hidden from the accessibility tree.
    fireEvent.click(await screen.findByLabelText("report.pdf"));
    expect(await screen.findByText("Using only this source")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Delete report.pdf"));
    expect(callsTo(api, "DELETE", "/api/v1/sources/source-1")).toHaveLength(0);
    fireEvent.click(screen.getByText("Delete source"));

    expect(await screen.findByText("No sources yet")).toBeInTheDocument();
    expect(callsTo(api, "DELETE", "/api/v1/sources/source-1")).toHaveLength(1);
  });
});
