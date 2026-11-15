import type { Metadata } from "next";
import { Suspense } from "react";
import OrbitApp from "./orbit-app";

export const metadata: Metadata = {
  title: "Overview | Orbit",
  description: "An academy admin dashboard with its setup guide powered by a LearnHouse course.",
};

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="ob-app" />}>
      <OrbitApp />
    </Suspense>
  );
}
