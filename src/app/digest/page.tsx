import type { Metadata } from "next";
import Digest from "@/components/digest/digest";

export const metadata: Metadata = {
  title: "Weekly digest: LearnHouse lessons by email",
  description: "A weekly email digest of new lessons, rendered as the email learners receive.",
};

export default function Page() {
  return <Digest />;
}
