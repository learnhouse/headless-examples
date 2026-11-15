import type { ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";

export default function TypingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="ty-root">
      <a href="#main" className="ty-skip">
        Skip to content
      </a>
      {children}
      <BackToDemos className="ty-demo-back" />
    </div>
  );
}
