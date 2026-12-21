"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "My day", icon: "M4 5h16M4 12h16M4 19h10" },
  { href: "/board", label: "Board", icon: "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z" },
  { href: "/projects", label: "Projects", icon: "M4 6h16M4 10h16M4 14h16M4 18h16" },
  { href: "/briefs", label: "Briefs", icon: "M6 3h9l3 3v15H6zM9 10h6M9 14h6" },
  { href: "/clients", label: "Clients", icon: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 6 2 6 5" },
];

const isOn = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function TopNav({ briefBadge }: { briefBadge: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="hidden gap-1 md:flex">
      {ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={isOn(path, i.href) ? "page" : undefined}
          className="-mb-[2px] flex items-center gap-2 border-b-4 border-transparent px-3 py-3 font-bold text-mut aria-[current=page]:border-accent aria-[current=page]:text-ink"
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
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t-2 border-ink bg-paper pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {ITEMS.map((i) => {
        const on = isOn(path, i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${on ? "text-accent" : "text-mut"}`}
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
    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] leading-5 font-bold text-white">
      {n > 99 ? "99+" : n}
      <span className="sr-only"> new</span>
    </span>
  );
}
