import type { Metadata } from "next";
import BackToDemos from "@/components/back-to-demos";
import HostPage from "@/components/searchbox/host-page";

export const metadata: Metadata = {
  title: "Search box: Brightloom",
  description: "A search box any site can add, with instant course and lesson results.",
};

export default function SearchboxPage() {
  return (
    <>
      <HostPage />
      <BackToDemos className="sb-demo-back" />
    </>
  );
}
