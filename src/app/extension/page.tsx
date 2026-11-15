import type { Metadata } from "next";
import Sidekick from "@/components/extension/sidekick";

export const metadata: Metadata = {
  title: "Sidekick: LearnHouse in a browser side panel",
  description: "A browser side panel that keeps your current lesson next to whatever you are reading.",
};

export default function Page() {
  return <Sidekick />;
}
