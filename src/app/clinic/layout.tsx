import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClinicShell } from "@/components/clinic/ui";

export const metadata: Metadata = {
  title: "CarePoint CE",
  description: "Continuing-education credits for clinicians. A headless portal built on the LearnHouse API.",
};

export default function ClinicLayout({ children }: { children: ReactNode }) {
  return <ClinicShell>{children}</ClinicShell>;
}
