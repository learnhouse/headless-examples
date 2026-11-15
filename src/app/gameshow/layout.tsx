import type { ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";

export default function GameshowLayout({ children }: { children: ReactNode }) {
  return (
    <div className="gs-root">
      <a href="#main" className="gs-skip">
        Skip to content
      </a>
      {children}
      <BackToDemos className="gs-demo-back" />
    </div>
  );
}
