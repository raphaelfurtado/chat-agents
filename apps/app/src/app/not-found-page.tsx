import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-start justify-center px-6 sm:px-10 lg:px-16">
      <title>Page not found | chat-agents</title>
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">
        This address doesn't match any page. Check the link or start from sign up.
      </p>
      <Link to="/auth/sign-up" className={buttonVariants({ className: "mt-6" })}>
        Go to sign up
      </Link>
    </main>
  );
}
