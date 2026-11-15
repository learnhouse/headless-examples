import type { ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";

export default function WordcloudLayout({ children }: { children: ReactNode }) {
  return (
    <div className="wc-root">
      <a href="#main" className="wc-skip">
        Skip to content
      </a>
      {children}
      <BackToDemos className="wc-demo-back" />
    </div>
  );
}
