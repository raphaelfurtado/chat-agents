import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import { PageHeading } from "@/components/page-heading";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/features/auth/session/session";
import { explainError } from "@/lib/api-client";
import { conversationQuery, type Expert, expertsQuery, startConversation } from "./chat-api";
import { Composer } from "./composer";
import { ExpertTable } from "./expert-table";

const START_KEY = ["start-conversation"];

/** Home: an empty chat. The first message creates the conversation and opens its page. */
export function NewChatPage() {
  const user = useOutletContext<SessionUser>();
  const experts = useQuery(expertsQuery);
  const navigate = useNavigate();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [attachedIds, setAttachedIds] = useState<string[]>([]);

  const expert =
    experts.data?.find(({ id }) => id === params.get("expert")) ?? experts.data?.at(0) ?? null;

  const start = useMutation({
    mutationKey: START_KEY,
    mutationFn: startConversation,
    onSuccess: async (conversation) => {
      client.setQueryData(conversationQuery(conversation.id).queryKey, conversation);
      await navigate(`/app/chats/${conversation.id}`);
    },
  });

  async function send(text: string): Promise<boolean> {
    // `isPending` only changes on the next render, too late for a double click.
    if (!expert || client.isMutating({ mutationKey: START_KEY }) > 0) return false;
    try {
      await start.mutateAsync({ expertId: expert.id, text, sourceIds: attachedIds });
      return true;
    } catch {
      return false;
    }
  }

  const chooseExpert = (id: string) => setParams({ expert: id }, { replace: true });

  return (
    <div className="-my-9 flex flex-1 flex-col sm:-my-14">
      <title>Home | chat-agents</title>
      <div className="pt-8 pb-6">
        <PageHeading>Welcome, {user.firstName}</PageHeading>
        <p className="mt-2 text-muted-foreground text-pretty">
          Choose who takes your question, then ask it below.
        </p>
      </div>
      <ExpertTable experts={experts.data} expertId={expert?.id} onChoose={chooseExpert}>
        {expert ? (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
            <div className="min-w-0">
              <p className="font-display text-title text-balance">{expert.name}</p>
              <p className="mt-3 text-pretty">{expert.description}</p>
            </div>
            <Agenda
              expert={expert}
              disabled={start.isPending}
              onSuggest={(text) => void send(text)}
            />
          </div>
        ) : null}
        {experts.isPending ? <p>Calling the experts to the table…</p> : null}
        {experts.isError ? (
          <>
            <p>The experts didn't load. Check your connection.</p>
            <Button className="mt-4" onClick={() => void experts.refetch()}>
              Reload experts
            </Button>
          </>
        ) : null}
      </ExpertTable>
      {experts.data && expert ? (
        <Composer
          experts={experts.data}
          expertId={expert.id}
          onChangeExpert={chooseExpert}
          attachedIds={attachedIds}
          onChangeAttached={setAttachedIds}
          onSend={send}
          sending={start.isPending}
          error={
            start.isError
              ? explainError(
                  start.error,
                  "Your message wasn't sent. Check your connection and try again.",
                )
              : null
          }
        />
      ) : null}
    </div>
  );
}

/** One sheet of paper on the table. Choosing a line sends it. */
function Agenda({
  expert,
  disabled,
  onSuggest,
}: {
  expert: Expert;
  disabled: boolean;
  onSuggest: (text: string) => void;
}) {
  return (
    <section className="min-w-0 rounded-sm bg-card px-5 pt-5 pb-3 shadow-sm sm:px-6">
      <h2 className="font-display text-section">Start with a question</h2>
      <ul className="mt-2 divide-y divide-border">
        {expert.suggestions.map((suggestion) => (
          <li key={suggestion}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSuggest(suggestion)}
              className="-mx-2 w-[calc(100%+1rem)] rounded-sm px-2 py-3 text-left text-pretty transition-colors hover:bg-(--tint) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-70"
            >
              {suggestion}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
