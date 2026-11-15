import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ReaderShell } from "./_components/shell";

export const metadata: Metadata = {
  title: "The Long Read",
  description: "Essay series worth reading slowly. A headless reader built on the LearnHouse API.",
};

export default function ReaderLayout({ children }: { children: ReactNode }) {
  return <ReaderShell>{children}</ReaderShell>;
}
