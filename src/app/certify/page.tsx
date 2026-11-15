import type { Metadata } from "next";
import ExamPicker from "@/components/certify/picker";

export const metadata: Metadata = {
  title: "Certify: certification exams",
  description: "Timed certification exams built from a course's quizzes, with a pass mark and certificate.",
};

export default function CertifyPage() {
  return <ExamPicker />;
}
