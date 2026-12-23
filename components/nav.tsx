"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "My day", icon: "M4 5h16M4 12h16M4 19h10" },
  { href: "/board", label: "Board", icon: "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z" },
  { href: "/projects", label: "Projects", icon: "M4 6h16M4 10h16M4 14h16M4 18h16" },
  { href: "/briefs", label: "Briefs", icon: "M6 3h9l3 3v15H6zM9 10h6M9 14h6" },
  { href: "/editors", label: "Editors", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6" },
  { href: "/work", label: "Work", icon: "M4 5h16v14H4zM10 9l5 3-5 3z" },
  { href: "/clients", label: "Clients", icon: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 6 2 6 5" },
];
/** Phones get six tabs; Clients stays in the top nav and on the project pages. */
const PHONE_ITEMS = ITEMS.filter((i) => i.href !== "/clients");

const isOn = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function TopNav({ briefBadge }: { briefBadge: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="inline-flex flex-wrap gap-0.5 rounded-[11px] border border-line bg-paper/60 p-1">
      {ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={isOn(path, i.href) ? "page" : undefined}
          className="flex h-8 items-center gap-2 rounded-lg px-3 text-[13px] font-semibold text-ink hover:bg-soft aria-[current=page]:bg-purple aria-[current=page]:font-bold aria-[current=page]:text-paper"
        >
          {i.label}
          {i.href === "/briefs" && briefBadge > 0 && <Badge n={briefBadge} />}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav({ briefBadge }: { briefBadge: number }) {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-panel/95 backdrop-blur pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {PHONE_ITEMS.map((i) => {
        const on = isOn(path, i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${on ? "text-lpurple" : "text-mut"}`}
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={i.icon} />
            </svg>
            {i.label}
            {i.href === "/briefs" && briefBadge > 0 && (
              <span className="absolute top-1.5 left-[calc(50%+6px)]">
                <Badge n={briefBadge} />
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <span className="inline-flex min-w-5 items-center justify-center rounded-full border border-ink/35 bg-maroon px-1.5 text-[11px] leading-5 font-bold text-ink">
      {n > 99 ? "99+" : n}
      <span className="sr-only"> new</span>
    </span>
  );
}
