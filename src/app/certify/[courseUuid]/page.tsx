import type { Metadata } from "next";
import ExamRoom from "@/components/certify/exam";

export const metadata: Metadata = { title: "Certify: exam" };

export default async function CertifyExamPage({ params }: { params: Promise<{ courseUuid: string }> }) {
  const { courseUuid } = await params;
  return <ExamRoom courseUuid={courseUuid} />;
}
