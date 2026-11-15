import type { Metadata } from "next";
import { ReviewSession } from "@/components/practice/session-routes";

export const metadata: Metadata = { title: "Drill: daily review" };

export default function ReviewPage() {
  return <ReviewSession />;
}
