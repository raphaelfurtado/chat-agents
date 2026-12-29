import { useOutletContext } from "react-router";
import { AppPage } from "@/app/app-page";
import { PageHeading, PageIntro } from "@/components/page-heading";
import type { SessionUser } from "@/features/auth/session/session";
import { cn } from "@/lib/utils";

const EXPERTS = [
  {
    role: "CEO",
    name: "CEO expert",
    focus: "Strategy and the full picture of your business",
    color: "bg-expert-ceo",
  },
  {
    role: "CMO",
    name: "CMO expert",
    focus: "Marketing plans grounded in your own data",
    color: "bg-expert-cmo",
  },
  {
    role: "CTO",
    name: "CTO expert",
    focus: "Technology decisions with real context",
    color: "bg-expert-cto",
  },
];

export function HomePage() {
  const user = useOutletContext<SessionUser>();

  return (
    <AppPage scene="seated" name={user.firstName}>
      <title>Home | chat-agents</title>
      <PageHeading>Welcome, {user.firstName}</PageHeading>
      <PageIntro>
        Your account is ready. chat-agents gives you experts who work like part of your team and
        answer with your company's own data.
      </PageIntro>

      <h2 className="mt-9 text-section">Who will join you</h2>
      <p className="mt-1 text-muted-foreground text-pretty">
        These experts aren't available yet. They'll show up here when they are.
      </p>
      <ul className="mt-5 divide-y divide-border border-y border-border">
        {EXPERTS.map((expert) => (
          <li key={expert.role} className="flex items-center gap-4 py-4">
            <span
              aria-hidden="true"
              className={cn(
                "grid h-10 w-14 shrink-0 place-items-center rounded-full text-sm font-bold",
                expert.color,
              )}
            >
              {expert.role}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">{expert.name}</span>
              <span className="block text-muted-foreground">{expert.focus}</span>
            </span>
          </li>
        ))}
      </ul>
    </AppPage>
  );
}
