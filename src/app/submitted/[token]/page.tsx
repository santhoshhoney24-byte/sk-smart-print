import { Suspense } from "react";
import SiteHeader from "@/components/SiteHeader";
import SubmittedCard from "@/components/SubmittedCard";

export default function Submitted() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-3 py-8 sm:px-6">
        <Suspense fallback={null}>
          <SubmittedCard />
        </Suspense>
      </main>
    </>
  );
}
