import React, { Suspense } from "react";
import { SubjectPracticeArena } from "../../components/practice/SubjectPracticeArena";

export default function SubjectPracticePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0F0320] text-[#FFD700] flex items-center justify-center text-sm font-bold">
          Loading 12 TNPSC Subjects &amp; Test Builder...
        </div>
      }
    >
      <SubjectPracticeArena />
    </Suspense>
  );
}
