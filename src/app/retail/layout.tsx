import type { Metadata } from "next";
import type { ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";

export const metadata: Metadata = {
  title: "Shift · Fernway Market training",
  description: "Five-minute lessons store staff open on a shared tablet between customers.",
};

export default function RetailLayout({ children }: { children: ReactNode }) {
  return (
    <div className="sh-root">
      <a href="#main" className="sh-skip">
        Skip to content
      </a>
      {children}
      <BackToDemos className="sh-demo-back" />
    </div>
  );
}
