import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";

function NotFoundContent({ to, label }: { to: string; label: string }) {
  return (
    <>
      <title>Page not found | chat-agents</title>
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">
        This address doesn't match any page. Check the link or start over.
      </p>
      <Link to={to} className={buttonVariants({ className: "mt-6" })}>
        {label}
      </Link>
    </>
  );
}

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-start justify-center px-6 sm:px-10 lg:px-16">
      <NotFoundContent to="/auth/sign-up" label="Go to sign up" />
    </main>
  );
}

/** 404 inside the private area, rendered within AppLayout's own landmark. */
export function PrivateNotFoundPage() {
  return <NotFoundContent to="/app" label="Go to home" />;
}
