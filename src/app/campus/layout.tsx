import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CampusShell } from "@/components/campus/shell";

export const metadata: Metadata = {
  title: "Northbridge U · Student portal",
  description: "A university portal with terms, modules and a weekly timetable, built on the LearnHouse API.",
};

export default function CampusLayout({ children }: { children: ReactNode }) {
  return <CampusShell>{children}</CampusShell>;
}
