"use client";

import Link from "next/link";
import { useTheme } from "./theme-provider";

const ITEMS = [
  { id: "catalog", label: "Catalog", path: "" },
  { id: "search", label: "Search", path: "/search" },
  { id: "learning", label: "My learning", path: "/learning" },
] as const;

/** Header pills shared by every creative theme. */
export default function ThemeNav({ active }: { active: (typeof ITEMS)[number]["id"] }) {
  const { theme } = useTheme();
  return (
    <nav className="t-header__nav" aria-label="Main">
      {ITEMS.map((item) => (
        <Link
          key={item.id}
          href={`/${theme}${item.path}`}
          className={`t-pill ${item.id === active ? "" : "t-pill--muted"}`}
          aria-current={item.id === active ? "page" : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
