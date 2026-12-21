import { Suspense } from "react";
import WorkoutTracker from "@/components/WorkoutTracker";

export default function WorkoutPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto max-w-6xl px-4 py-16 text-center font-mono text-primary">
          Loading AI Workout Tracker...
        </div>
      }
    >
      <WorkoutTracker />
    </Suspense>
  );
}
