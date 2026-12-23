import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { LogoTile } from "@/components/logo-mark";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; email?: string }> }) {
  const { next, error, email } = await searchParams;
  const problem =
    error === "access"
      ? `${email || "That account"} isn't on the Suite004 access list. Sign in with your Suite004 or Edit Lobby Google account, or ask Aravind to add you.`
      : error === "google"
        ? "Google sign-in isn't available right now. Use the email link below instead."
        : error === "google-cancelled"
          ? "Google sign-in was cancelled. Try again, or use the email link below."
          : error === "link"
            ? "That link didn't work. It may have expired, or it opened in a different browser or app. Use Google, or send a new link and open it in this browser."
            : null;
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-[max(2.5rem,env(safe-area-inset-top))]">
      <div className="card w-full max-w-md p-6 md:p-8">
        <LogoTile size={56} />
        <h1 className="mt-5 text-[34px]">Suite004 · Projects</h1>
        <p className="mt-2 text-mut">Premium client projects, briefs and deadlines. For Suite004 PMs and founders.</p>
        {problem && (
          <p role="alert" className="mt-6 rounded-lg border border-maroon bg-maroon/30 px-3 py-2 text-sm">
            {problem}
          </p>
        )}
        <LoginForm next={next ?? "/"} />
      </div>
    </main>
  );
}
