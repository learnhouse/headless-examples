import type { ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";

export default function FocusLayout({ children }: { children: ReactNode }) {
  return (
    <div className="fo-root">
      <a href="#main" className="fo-skip">
        Skip to the reading pane
      </a>
      {children}
      <BackToDemos className="fo-demo-back" />
    </div>
  );
}
