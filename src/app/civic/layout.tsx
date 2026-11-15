import type { Metadata } from "next";
import type { ReactNode } from "react";
import CivicShell from "@/components/civic/shell";

export const metadata: Metadata = {
  title: "CityLearn · City of Harbor Vale",
  description: "Accessible public training for residents and city staff, plain and high-contrast.",
};

export default function CivicLayout({ children }: { children: ReactNode }) {
  return <CivicShell>{children}</CivicShell>;
}
