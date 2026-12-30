import { Link } from "react-router";
import { PageHeading, PageIntro } from "@/components/page-heading";
import { SplitPage } from "@/components/split-page";
import { buttonVariants } from "@/components/ui/button";
import { AppPage } from "./app-page";

function NotFoundContent({ to, label }: { to: string; label: string }) {
  return (
    <>
      <title>Page not found | chat-agents</title>
      <PageHeading>Page not found</PageHeading>
      <PageIntro>This address doesn't match any page. Check the link or start over.</PageIntro>
      <Link to={to} className={buttonVariants({ size: "lg", className: "mt-7" })}>
        {label}
      </Link>
    </>
  );
}

export function NotFoundPage() {
  return (
    <SplitPage scene="empty" caption="There's nothing on this table.">
      <NotFoundContent to="/auth/sign-up" label="Go to sign up" />
    </SplitPage>
  );
}

/** 404 inside the private area, rendered within AppLayout's own landmark. */
export function PrivateNotFoundPage() {
  return (
    <AppPage scene="empty">
      <NotFoundContent to="/app" label="Go to home" />
    </AppPage>
  );
}
