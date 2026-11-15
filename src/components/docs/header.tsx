"use client";

import Link from "next/link";
import { MenuIcon, NorthstarMark, SearchIcon } from "./icons";
import { useModKey, usePalette } from "./palette";

export default function DocsHeader({
  onMenu,
  menuOpen,
}: {
  /** Shown on small screens when the page has a sidebar drawer. */
  onMenu?: () => void;
  menuOpen?: boolean;
}) {
  const palette = usePalette();
  const mod = useModKey();
  const learnhouse = process.env.NEXT_PUBLIC_EMBED_URL || "http://localhost:3000";

  return (
    <header className="ns-header">
      <a href="#main" className="ns-skip">
        Skip to content
      </a>
      <div className="ns-header__inner">
        {onMenu && (
          <button
            type="button"
            className="ns-header__menu"
            onClick={onMenu}
            aria-label="Open navigation"
            aria-expanded={!!menuOpen}
            aria-controls="ns-sidebar"
          >
            <MenuIcon size={18} />
          </button>
        )}
        <Link href="/docs" className="ns-brand" aria-label="Northstar Docs home">
          <NorthstarMark size={26} />
          <span className="ns-brand__name">Northstar</span>
          <span className="ns-brand__tag">Docs</span>
        </Link>

        <button type="button" className="ns-header__search" onClick={() => palette.open()}>
          <SearchIcon size={15} />
          <span className="ns-header__search-label">Search docs</span>
          <span className="ns-kbds" aria-hidden="true">
            <kbd>{mod}</kbd>
            <kbd>K</kbd>
          </span>
        </button>

        <nav className="ns-header__nav" aria-label="Site">
          <Link href="/docs" className="ns-header__link">
            Guides
          </Link>
          <a href={learnhouse} className="ns-header__link" target="_blank" rel="noopener noreferrer">
            Community
          </a>
        </nav>
      </div>
    </header>
  );
}
