"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  {
    href: "/mobile",
    label: "Home",
    match: (p: string) => p === "/mobile" || p.startsWith("/mobile/courses"),
    icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  },
  {
    href: "/mobile/search",
    label: "Search",
    match: (p: string) => p.startsWith("/mobile/search"),
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </>
    ),
  },
  {
    href: "/mobile/learning",
    label: "Learning",
    match: (p: string) => p.startsWith("/mobile/learning"),
    icon: (
      <>
        <path d="M4 19V5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z" />
        <path d="M4 19a2 2 0 0 1 2-2h12" />
      </>
    ),
  },
];

/** iOS-style tab bar pinned to the bottom of the phone frame. */
export default function MobileTabBar() {
  const pathname = usePathname() || "";
  return (
    <nav className="phone__tabs" aria-label="App">
      {TABS.map((t) => {
        const active = t.match(pathname);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`phone__tab ${active ? "is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {t.icon}
            </svg>
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
