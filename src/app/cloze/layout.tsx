import type { ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";

export default function ClozeLayout({ children }: { children: ReactNode }) {
  return (
    <div className="cz-root">
      <a href="#main" className="cz-skip">
        Skip to content
      </a>
      {children}
      <BackToDemos className="cz-demo-back" />
    </div>
  );
}
