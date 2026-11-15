import type { Metadata } from "next";
import BackToDemos from "@/components/back-to-demos";
import Intranet from "@/components/progress/intranet";

export const metadata: Metadata = {
  title: "Progress widget: Halden Hub",
  description: "A learning-progress widget for an intranet home page, with assigned courses and due dates.",
};

export default function ProgressPage() {
  return (
    <>
      <Intranet />
      <BackToDemos className="pg-demo-back" />
    </>
  );
}
