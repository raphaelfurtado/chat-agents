import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import { PageHeading, PageIntro } from "@/components/page-heading";
import { RoundTable } from "@/components/round-table";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/features/auth/session/session";
import { explainError } from "@/lib/api-client";
import { conversationQuery, type Expert, expertsQuery, startConversation } from "./chat-api";
import { Composer } from "./composer";
import { ExpertBadge } from "./expert-badge";

const START_KEY = ["start-conversation"];

/** Short names that fit on the seats of the table. */
const SEAT_LABELS: Record<string, string> = {
  "sales-director": "Sales",
  "customer-success-director": "Success",
  "customer-hero-director": "Hero",
};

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

  return (
    <div className="-my-9 flex flex-1 flex-col sm:-my-14">
      <title>Home | chat-agents</title>
      <div className="grid flex-1 items-center gap-10 pt-9 pb-24 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,27.5rem)] lg:gap-16">
        <div className="min-w-0">
          <PageHeading>Welcome, {user.firstName}</PageHeading>
          {expert ? (
            <Introduction
              expert={expert}
              disabled={start.isPending}
              onSuggest={(text) => void send(text)}
            />
          ) : null}
          {experts.isPending ? <PageIntro>Calling the experts to the table…</PageIntro> : null}
          {experts.isError ? (
            <>
              <PageIntro>The experts didn't load. Check your connection.</PageIntro>
              <Button className="mt-5" onClick={() => void experts.refetch()}>
                Reload experts
              </Button>
            </>
          ) : null}
        </div>
        <RoundTable
          scene="seated"
          surface="page"
          name={user.firstName}
          experts={experts.data?.map(({ id, name, color }) => ({
            label: SEAT_LABELS[id] ?? name,
            color,
            active: id === expert?.id,
          }))}
          className="mx-auto w-full max-w-72 lg:max-w-110"
        />
      </div>
      {experts.data && expert ? (
        <Composer
          experts={experts.data}
          expertId={expert.id}
          onChangeExpert={(id) => setParams({ expert: id }, { replace: true })}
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

function Introduction({
  expert,
  disabled,
  onSuggest,
}: {
  expert: Expert;
  disabled: boolean;
  onSuggest: (text: string) => void;
}) {
  return (
    <>
      <div className="mt-6">
        <ExpertBadge expert={expert} />
        <p className="mt-2.5 text-muted-foreground text-pretty">{expert.description}</p>
      </div>
      <h2 className="mt-8 text-section">Start with a question</h2>
      <ul className="mt-3 divide-y divide-border border-y border-border">
        {expert.suggestions.map((suggestion) => (
          <li key={suggestion}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSuggest(suggestion)}
              className="w-full rounded-sm px-2 py-3.5 text-left text-pretty transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-70"
            >
              {suggestion}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
