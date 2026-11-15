import type { ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";

export default function PracticeLayout({ children }: { children: ReactNode }) {
  return (
    <div className="pr-root">
      <a href="#main" className="pr-skip">
        Skip to content
      </a>
      {children}
      <BackToDemos className="pr-demo-back" />
    </div>
  );
}
