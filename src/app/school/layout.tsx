import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Maple School",
  description: "A class page where a teacher assigns lessons and students see what is due. Built on the LearnHouse API.",
};

export default function SchoolLayout({ children }: { children: ReactNode }) {
  return (
    <div className="ms">
      <a href="#main" className="ms-skip">
        Skip to content
      </a>
      {children}
    </div>
  );
}
