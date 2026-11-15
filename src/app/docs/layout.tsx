import type { Metadata } from "next";
import BackToDemos from "@/components/back-to-demos";
import { PaletteProvider } from "@/components/docs/palette";

export const metadata: Metadata = {
  title: "Northstar Docs",
  description: "Guides and references for every part of the product.",
};

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <PaletteProvider>
      {children}
      <BackToDemos className="ns-back" />
    </PaletteProvider>
  );
}
