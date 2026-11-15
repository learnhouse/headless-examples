import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CorporateShell } from "@/components/corporate/ui";

export const metadata: Metadata = {
  title: "Acme Academy",
  description: "Mandatory training with due dates, completion status and a manager view. Built on the LearnHouse API.",
};

export default function CorporateLayout({ children }: { children: ReactNode }) {
  return <CorporateShell>{children}</CorporateShell>;
}
