import type { Metadata } from "next";
import type { ReactNode } from "react";
import FloorShell from "@/components/factory/shell";

export const metadata: Metadata = {
  title: "Floor · Halden Works training kiosk",
  description: "A rugged shop-floor kiosk with big buttons and safety checks before each shift.",
};

export default function FactoryLayout({ children }: { children: ReactNode }) {
  return <FloorShell>{children}</FloorShell>;
}
