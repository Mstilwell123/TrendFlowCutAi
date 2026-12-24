"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/app", label: "Talk" },
  { href: "/app/approve", label: "Approve" },
  { href: "/app/send", label: "Send" },
  { href: "/app/upload", label: "Editor" },
  { href: "/app/review", label: "Review" },
  { href: "/app/research", label: "Research" },
  { href: "/app/jobs", label: "Pipeline" },
  { href: "/app/billing", label: "Usage" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/app" className="brand">
          TrendFlow<span>.ai</span>
        </Link>
        <nav className="nav">
          {LINKS.map((link) => {
            const active =
              link.href === "/app"
                ? pathname === "/app"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={active ? "active" : ""}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="page">{children}</main>
    </div>
  );
}
