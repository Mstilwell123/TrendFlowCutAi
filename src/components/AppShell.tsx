"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/app", label: "Create", short: "Create", match: (path: string) => path === "/app" || path.startsWith("/app/check") || path.startsWith("/app/send") || path.startsWith("/app/approve") || path.startsWith("/app/editor") },
  { href: "/app/learn", label: "Learn", short: "Learn", match: (path: string) => path.startsWith("/app/learn") },
  { href: "/app/dna", label: "DNA", short: "DNA", match: (path: string) => path.startsWith("/app/dna") },
  { href: "/app/connections", label: "Connections", short: "Connect", match: (path: string) => path.startsWith("/app/connections") },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/app" className="brand" aria-label="TrendFlow">
          <span className="brand-mark" aria-hidden="true">
            ▮▮
          </span>
          <span className="brand-name">
            TrendFlow
            <small>Version 4.1</small>
          </span>
        </Link>
        <nav className="nav" aria-label="Main">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={link.match(pathname) ? "active" : ""}
              aria-label={link.label}
            >
              <>
                <span className="nav-label-full">{link.label}</span>
                <span className="nav-label-short">{link.short}</span>
              </>
            </Link>
          ))}
        </nav>
      </header>
      <main className="page">{children}</main>
    </div>
  );
}
