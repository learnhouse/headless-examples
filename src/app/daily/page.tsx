import type { Metadata } from "next";
import Daily from "@/components/daily/daily";

export const metadata: Metadata = {
  title: "Daily: one lesson card a day",
  description: "One bite-sized lesson card a day, swiped like stories, with a streak to keep.",
};

export default function DailyPage() {
  return <Daily />;
}
