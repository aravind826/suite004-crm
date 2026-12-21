import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <main className="min-h-dvh border-t-8 border-ink px-5 pt-[max(2.5rem,env(safe-area-inset-top))]">
      <div className="mx-auto max-w-md">
        <h1 className="text-[40px]">Suite004 CRM</h1>
        <p className="mt-2 text-mut">Premium client projects, briefs and deadlines. For Suite004 PMs and founders.</p>
        {error === "link" && (
          <p className="mt-6 border-l-4 border-accent bg-soft px-3 py-2 text-sm">
            That sign-in link has expired or was opened in a different browser. Request a new one below.
          </p>
        )}
        <LoginForm next={next ?? "/"} />
      </div>
    </main>
  );
}
