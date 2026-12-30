import { Inject, Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { findExpert } from "../../experts/domain/experts";
import {
  describeFailure,
  ProviderNotConfiguredError,
  ProviderRefusalError,
} from "../../shared/ai/ai-errors";
import { ChatMetrics } from "../domain/chat-metrics";
import type { Answer, Conversation, MediaKind } from "../domain/conversation";
import { ConversationRepository } from "../domain/conversation.repository";
import {
  ExpertAgent,
  type ExpertEvent,
  type ExpertRequest,
  type Turn,
} from "../domain/expert-agent";
import { MediaFiles } from "../domain/media-files";

/** What a page following an answer receives. `answer` always has the whole current state. */
export type AnswerEvent =
  | { type: "snapshot"; answer: Answer; pendingMedia: MediaKind | null }
  | { type: "delta"; text: string }
  | { type: "media"; kind: MediaKind }
  | { type: "done"; answer: Answer };

type Subscriber = (event: AnswerEvent) => void;

type ActiveAnswer = {
  answer: Answer;
  pendingMedia: MediaKind | null;
  subscribers: Set<Subscriber>;
  controller: AbortController;
  finished: Promise<void>;
};

/** Earlier turns, without the question being answered nor the empty answer. */
function historyOf(conversation: Conversation): Turn[] {
  return conversation.messages.slice(0, -2).flatMap((message): Turn[] => {
    if (message.role === "person") return [{ role: "person", text: message.text }];

    const media = message.media.map(({ kind, altText }) => `(Generated ${kind}: ${altText})`);
    const text = [message.text, ...media].filter(Boolean).join("\n");
    return text ? [{ role: "expert", name: findExpert(message.expertId).name, text }] : [];
  });
}

/**
 * Generates answers in the background, so closing the page does not lose them, and lets any
 * number of pages follow one. Answers in progress live in memory: this assumes a single API
 * process, and a restart leaves them marked as interrupted.
 */
@Injectable()
export class AnswerGenerator implements OnApplicationBootstrap {
  private readonly logger = new Logger(AnswerGenerator.name);
  /** By conversation, which has at most one answer in progress. */
  private readonly active = new Map<string, ActiveAnswer>();

  constructor(
    @Inject(ConversationRepository) private readonly conversations: ConversationRepository,
    @Inject(ExpertAgent) private readonly agent: ExpertAgent,
    @Inject(MediaFiles) private readonly files: MediaFiles,
    @Inject(ChatMetrics) private readonly metrics: ChatMetrics,
  ) {}

  /** The API must start even without a database, so a failure here is only logged. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const count = await this.conversations.interruptUnfinished();
      if (count > 0) this.logger.warn({ event: "chat.answers.interrupted", count });
    } catch (error) {
      this.logger.error({ event: "chat.recovery_failed", cause: describeFailure(error) });
    }
  }

  /** @param conversation as returned by a new turn: a question and its empty answer at the end. */
  start(conversation: Conversation): void {
    const answer = conversation.messages.at(-1);
    const question = conversation.messages.at(-2);

    if (answer?.role !== "expert" || question?.role !== "person") {
      throw new Error("The conversation has no question waiting for an answer.");
    }

    const active: ActiveAnswer = {
      answer: { ...answer },
      pendingMedia: null,
      subscribers: new Set(),
      controller: new AbortController(),
      finished: Promise.resolve(),
    };
    this.active.set(conversation.id, active);
    active.finished = this.run(active, {
      userId: conversation.userId,
      conversationId: conversation.id,
      expertId: answer.expertId,
      question: question.text,
      history: historyOf(conversation),
      sourceIds: conversation.sourceIds,
    });
  }

  /** Stops the answer in progress and waits until its partial text is stored. */
  async stop(conversationId: string): Promise<void> {
    const active = this.active.get(conversationId);
    if (!active) return;

    active.controller.abort();
    await active.finished;
  }

  /**
   * Follows the answer in progress: sends its current state right away and then every change.
   *
   * @returns a function that stops following, or `null` when nothing is in progress.
   */
  follow(conversationId: string, subscriber: Subscriber): (() => void) | null {
    const active = this.active.get(conversationId);
    if (!active) return null;

    subscriber({
      type: "snapshot",
      answer: { ...active.answer },
      pendingMedia: active.pendingMedia,
    });
    active.subscribers.add(subscriber);

    return () => active.subscribers.delete(subscriber);
  }

  /** Never rejects. */
  private async run(active: ActiveAnswer, request: ExpertRequest): Promise<void> {
    const { answer, controller } = active;
    const { signal } = controller;
    const startedAt = performance.now();
    let firstTextAt: number | null = null;

    this.logger.log({
      event: "chat.answer.started",
      conversationId: request.conversationId,
      userId: request.userId,
      expert: request.expertId,
    });

    try {
      for await (const event of this.agent.answer(request, signal)) {
        if (signal.aborted) break;
        if (event.type === "text") firstTextAt ??= performance.now();
        await this.apply(active, request.userId, event);
      }
      answer.status = signal.aborted ? "interrupted" : "completed";
    } catch (error) {
      this.applyFailure(answer, error, signal.aborted);
    }

    const elapsed = (until: number) => (until - startedAt) / 1_000;
    const log = {
      event: "chat.answer.finished",
      conversationId: request.conversationId,
      userId: request.userId,
      expert: request.expertId,
      status: answer.status,
      ...(answer.failure ? { reason: answer.failure } : {}),
    };
    if (answer.failure) this.logger.warn(log);
    else this.logger.log(log);
    this.metrics.recordAnswer({
      expert: request.expertId,
      status: answer.status === "streaming" ? "failed" : answer.status,
      failure: answer.failure,
      durationSeconds: elapsed(performance.now()),
      firstTextSeconds: firstTextAt === null ? null : elapsed(firstTextAt),
    });

    await this.persist(answer);
    // Only now: a page that reloads after `done` must find the answer in the database.
    this.active.delete(request.conversationId);
    this.publish(active, { type: "done", answer: { ...answer } });
  }

  private async apply(active: ActiveAnswer, userId: string, event: ExpertEvent): Promise<void> {
    const { answer } = active;

    switch (event.type) {
      case "text":
        answer.text += event.text;
        this.publish(active, { type: "delta", text: event.text });
        break;
      case "citations":
        answer.citations = event.citations;
        break;
      case "media_started":
        active.pendingMedia = event.kind;
        this.publish(active, { type: "media", kind: event.kind });
        break;
      case "media_failed":
        answer.failure = event.failure;
        break;
      case "media": {
        const media = {
          id: randomUUID(),
          kind: event.kind,
          mimeType: event.mimeType,
          altText: event.altText,
        };
        await this.files.save(userId, media.id, event.data);
        await this.conversations.addMedia(answer.id, { ...media, userId });
        answer.media = [...answer.media, media];
        this.metrics.recordMedia(event.kind);
        break;
      }
    }
  }

  private applyFailure(answer: Answer, error: unknown, aborted: boolean): void {
    if (aborted) {
      answer.status = "interrupted";
      return;
    }
    if (error instanceof ProviderRefusalError) {
      answer.status = "refused";
      answer.failure = "refused";
      // Whatever arrived before the refusal must not be shown as an answer.
      answer.text = "";
      return;
    }

    answer.status = "failed";
    answer.failure =
      error instanceof ProviderNotConfiguredError ? "provider_not_configured" : "provider_failed";
    this.logger.error({
      event: "chat.answer.failed",
      answerId: answer.id,
      cause: describeFailure(error),
    });
  }

  private async persist({ id, status, text, failure, citations }: Answer): Promise<void> {
    try {
      await this.conversations.finishAnswer(id, { status, text, failure, citations });
    } catch (error) {
      this.logger.error({
        event: "chat.answer.not_stored",
        answerId: id,
        cause: describeFailure(error),
      });
    }
  }

  private publish(active: ActiveAnswer, event: AnswerEvent): void {
    for (const subscriber of active.subscribers) subscriber(event);
  }
}
