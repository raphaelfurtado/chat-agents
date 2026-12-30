import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { PrivateNotFoundPage } from "@/app/not-found-page";
import { PageHeading } from "@/components/page-heading";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, explainError } from "@/lib/api-client";
import { AnswerView } from "./answer-view";
import {
  type Answer,
  answerInProgress,
  type Conversation,
  conversationQuery,
  type Expert,
  expertsQuery,
  type NewQuestion,
  retryAnswer,
  sendMessage,
  stopAnswer,
} from "./chat-api";
import { Composer } from "./composer";
import { useAnswerStream } from "./use-answer-stream";

export function ConversationPage() {
  const { conversationId = "" } = useParams();
  const conversation = useQuery(conversationQuery(conversationId));
  const experts = useQuery(expertsQuery);

  if (conversation.data && experts.data) {
    return (
      // A new key per conversation, so drafts and choices do not leak between them.
      <Chat key={conversationId} conversation={conversation.data} experts={experts.data} />
    );
  }

  if (conversation.error instanceof ApiError && conversation.error.status === 404) {
    return <PrivateNotFoundPage />;
  }

  if (conversation.isError || experts.isError) {
    return (
      <>
        <title>Chat unavailable | chat-agents</title>
        <PageHeading>This chat didn't load</PageHeading>
        <Alert variant="error" className="mt-5 max-w-xl">
          Check your connection and try again.
        </Alert>
        <div>
          <Button
            className="mt-6"
            onClick={() => {
              void conversation.refetch();
              void experts.refetch();
            }}
          >
            Try again
          </Button>
        </div>
      </>
    );
  }

  return (
    <output className="flex items-center gap-3 text-muted-foreground">
      <title>Loading | chat-agents</title>
      <Spinner />
      Loading the chat…
    </output>
  );
}

function Chat({ conversation, experts }: { conversation: Conversation; experts: Expert[] }) {
  const { id, messages } = conversation;
  const client = useQueryClient();
  const inProgress = answerInProgress(conversation);
  const lastAnswer = messages.filter((message) => message.role === "expert").at(-1);
  const [expertId, setExpertId] = useState(lastAnswer?.expertId ?? experts[0]?.id ?? "");
  /** `null` until the person changes the sources that came with the conversation. */
  const [changedIds, setChangedIds] = useState<string[] | null>(null);
  const attachedIds = changedIds ?? conversation.sourceIds;

  useAnswerStream(id, inProgress?.id ?? null);
  useFollowScroll(messages.length);

  const store = useCallback(
    (updated: Conversation) => client.setQueryData(conversationQuery(id).queryKey, updated),
    [client, id],
  );
  const send = useMutation({
    // A refetch that started before would bring the conversation without this message.
    onMutate: () => client.cancelQueries({ queryKey: conversationQuery(id).queryKey }),
    mutationFn: (question: NewQuestion) => sendMessage(id, question),
    onSuccess: (updated) => {
      store(updated);
      setChangedIds(null);
    },
  });
  const stop = useMutation({ mutationFn: () => stopAnswer(id), onSuccess: store });
  const { mutate: retry, ...retrying } = useMutation({
    mutationFn: () => retryAnswer(id),
    onSuccess: store,
  });
  const error = send.error ?? stop.error ?? retrying.error;

  const findExpert = (wanted: string) =>
    experts.find((expert) => expert.id === wanted) ?? { name: wanted, color: "muted" };

  return (
    <div className="-my-9 flex flex-1 flex-col sm:-my-14">
      <title>Chat | chat-agents</title>
      <h1 className="sr-only">Chat with your experts</h1>
      {/* The space at the end keeps the floating button off the last message. */}
      <ol className="mx-auto w-full max-w-180 flex-1 space-y-8 pt-9 pb-24 sm:pt-12">
        {messages.map((message) => (
          <li key={message.id}>
            {message.role === "person" ? (
              <div className="ml-auto w-fit max-w-[88%] rounded-xl bg-secondary px-4 py-3 break-words whitespace-pre-wrap">
                <span className="sr-only">You asked: </span>
                {message.text}
              </div>
            ) : (
              <AnswerView
                answer={message}
                expert={findExpert(message.expertId)}
                onRetry={message === lastAnswer && !inProgress ? retry : undefined}
                retrying={retrying.isPending}
              />
            )}
          </li>
        ))}
      </ol>
      <Announcement answer={lastAnswer} name={findExpert(lastAnswer?.expertId ?? "").name} />
      <Composer
        experts={experts}
        expertId={expertId}
        onChangeExpert={setExpertId}
        attachedIds={attachedIds}
        onChangeAttached={(change) =>
          setChangedIds((current) => change(current ?? conversation.sourceIds))
        }
        onSend={async (text) => {
          stop.reset();
          retrying.reset();
          try {
            await send.mutateAsync({ expertId, text, sourceIds: attachedIds });
            return true;
          } catch {
            return false;
          }
        }}
        sending={send.isPending}
        onStop={inProgress ? () => stop.mutate() : undefined}
        stopping={stop.isPending}
        error={
          error
            ? explainError(error, "That didn't work. Check your connection and try again.")
            : null
        }
        action={
          <Link to="/app" className={buttonVariants({ variant: "outline", size: "sm" })}>
            New chat
          </Link>
        }
      />
    </div>
  );
}

const OUTCOMES: Record<Answer["status"], string> = {
  streaming: "is answering",
  completed: "finished answering",
  interrupted: "stopped answering",
  failed: "could not answer",
  refused: "declined to answer",
};

/** Tells screen readers when an answer starts and ends, but not every piece of it. */
function Announcement({ answer, name }: { answer: Answer | undefined; name: string }) {
  const [initial] = useState(answer);
  // Opening an old conversation is not news.
  const news = answer && (answer.id !== initial?.id || answer.status !== initial.status);

  return (
    <output className="sr-only">
      {news || answer?.status === "streaming"
        ? `${name} ${OUTCOMES[answer?.status ?? "completed"]}`
        : ""}
    </output>
  );
}

const NEAR_BOTTOM_PIXELS = 160;

/**
 * Goes to the end when there is a new message, and follows the text while it is written unless
 * the person scrolled up to read.
 */
function useFollowScroll(messageCount: number) {
  const following = useRef(true);
  const previousCount = useRef(0);

  useEffect(() => {
    const track = () => {
      const { scrollHeight, clientHeight } = document.documentElement;
      following.current = scrollHeight - window.scrollY - clientHeight < NEAR_BOTTOM_PIXELS;
    };
    window.addEventListener("scroll", track, { passive: true });
    return () => window.removeEventListener("scroll", track);
  }, []);

  useEffect(() => {
    // The page grows with the answer, with its media and with the bar at the bottom.
    const observer = new ResizeObserver(() => {
      if (following.current) {
        window.scrollTo({ top: document.documentElement.scrollHeight });
      }
    });
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (previousCount.current === messageCount) return;
    previousCount.current = messageCount;
    following.current = true;
    window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [messageCount]);
}
