import type { Metadata } from "next";
import type { ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";

export const metadata: Metadata = {
  title: "Volunteer Hub · Northside Food Collective",
  description: "Short training a volunteer finishes before their first shift.",
};

export default function NonprofitLayout({ children }: { children: ReactNode }) {
  return (
    <div className="vh-root">
      <a href="#main" className="vh-skip">
        Skip to content
      </a>
      {children}
      <BackToDemos className="vh-demo-back" />
    </div>
  );
}
