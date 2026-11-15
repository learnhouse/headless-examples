import type { Metadata } from "next";
import TeamView from "@/components/corporate/team";

export const metadata: Metadata = { title: "Team compliance · Acme Academy" };

export default function Page() {
  return <TeamView />;
}
