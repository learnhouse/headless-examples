"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Certificate } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";

export function CertifyShell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="ct-root">
      <a href="#main" className="ct-skip">
        Skip to content
      </a>
      <header className="ct-top">
        <div className="ct-top__inner">
          <Link href="/certify" className="ct-brand">
            <Certificate size={24} weight="duotone" aria-hidden="true" />
            Certify
          </Link>
          {right}
        </div>
      </header>
      {children}
      <BackToDemos className="ct-demo-back" />
    </div>
  );
}
