import Link from "next/link";
import { BottomNav, TopNav } from "@/components/nav";
import { LiveRefresh } from "@/components/live-refresh";
import { countUnseenBriefs, getViewer } from "@/lib/data";
import { signOut } from "../login/actions";
import { LogoTile } from "@/components/logo-mark";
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
      <main className="mx-auto max-w-md px-5 pt-10">
        <LogoTile size={52} />
        <h1 className="mt-5 text-3xl">No access yet</h1>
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
      <header className="pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-3 px-4 pt-4 md:px-6 md:pt-6">
          <Link href="/" className="flex items-center gap-3" aria-label="Suite004 projects, my day">
            <LogoTile size={44} />
            <span className="font-display text-[22px] leading-none font-bold tracking-tight md:text-[26px]">
              Suite004 <span className="text-mut">·</span> Projects
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/projects/new" className="btn-pri min-h-10 px-3 text-sm md:px-4">
              <span>
                + New<span className="hidden sm:inline"> project</span>
              </span>
            </Link>
            <form action={signOutAndLeave}>
              <button className="btn-sm hidden min-h-10 lg:inline-flex" title={viewer.email}>
                Sign out
              </button>
            </form>
          </div>
          <div className="hidden w-full md:block">
            <TopNav briefBadge={unseen} />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1320px] px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-6 md:pb-16">
        {children}
      </main>
      <BottomNav briefBadge={unseen} />
    </>
  );
}
