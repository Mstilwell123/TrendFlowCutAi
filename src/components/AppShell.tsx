"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BackIcon, BarsIcon, CameraIcon, PersonIcon } from "@/components/Icons";

const TABS = [
  { href: "/app", label: "Make a video", Icon: CameraIcon },
  { href: "/app/dna", label: "How it’s going", Icon: BarsIcon },
  { href: "/app/connections", label: "Settings", Icon: PersonIcon },
];

/** Screens that draw their own backdrop and panel. Everything else gets a plain page. */
const DESIGNED = ["/app", "/app/check", "/app/send", "/app/dna", "/app/connections"];

export function TabBar() {
  const pathname = usePathname();
  const current = pathname.startsWith("/app/dna")
    ? "/app/dna"
    : pathname.startsWith("/app/connections") || pathname.startsWith("/app/learn")
      ? "/app/connections"
      : "/app";
  return (
    <nav className="tab-bar" aria-label="Main">
      {TABS.map(({ href, label, Icon }) => (
        <Link key={href} href={href} aria-current={current === href ? "page" : undefined}>
          <Icon />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const midTask = pathname === "/app/check" || pathname === "/app/send";
  return (
    <div className="app">
      <main className="app-main">
        {DESIGNED.includes(pathname) ? (
          children
        ) : (
          <>
            <Link href="/app/connections" className="back-line">
              <BackIcon /> Settings
            </Link>
            <div className="page">{children}</div>
          </>
        )}
      </main>
      {midTask ? null : <TabBar />}
    </div>
  );
}
