import Link from "next/link";
import { BottomNav, TopNav } from "@/components/nav";
import { LiveRefresh } from "@/components/live-refresh";
import { countUnseenBriefs, getViewer } from "@/lib/data";
import { signOut } from "../login/actions";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

async function signOutAndLeave() {
  "use server";
  await signOut();
  redirect("/login");
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();

  if (!viewer.isTeam) {
    return (
      <main className="mx-auto max-w-md border-t-8 border-ink px-5 pt-10">
        <h1 className="text-3xl">No access yet</h1>
        <p className="mt-3 text-mut">
          {viewer.email} is signed in but isn't on the Suite004 PM and founder list. Ask Aravind to add you.
        </p>
        <form action={signOutAndLeave} className="mt-6">
          <button className="btn">Sign out</button>
        </form>
      </main>
    );
  }

  const unseen = await countUnseenBriefs();

  return (
    <>
      <LiveRefresh />
      <header className="border-t-8 border-ink pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 border-b-2 border-ink px-4 md:px-5">
          <Link href="/" className="py-3 text-lg font-extrabold [font-stretch:112%] md:mr-4">
            Suite004 <span className="text-accent">CRM</span>
          </Link>
          <TopNav briefBadge={unseen} />
          <div className="ml-auto flex items-center gap-2">
            <Link href="/projects/new" className="btn-pri min-h-10 px-3 text-sm md:min-h-11 md:px-4 md:text-base">
              <span>
                + New<span className="hidden sm:inline"> project</span>
              </span>
            </Link>
            <form action={signOutAndLeave}>
              <button className="hidden min-h-10 px-2 text-sm text-mut hover:text-ink lg:block" title={viewer.email}>
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-4 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-5 md:pb-16">
        {children}
      </main>
      <BottomNav briefBadge={unseen} />
    </>
  );
}
