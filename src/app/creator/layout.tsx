import type { Metadata } from "next";
import type { ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";

export const metadata: Metadata = {
  title: "Course Creation Mastery · Noor Valdés Studio",
  description: "A creator’s sales page for their course, with curriculum and preview lessons.",
};

export default function CreatorLayout({ children }: { children: ReactNode }) {
  return (
    <div className="st-root">
      <a href="#main" className="st-skip">
        Skip to content
      </a>
      {children}
      <BackToDemos className="st-demo-back" />
    </div>
  );
}
