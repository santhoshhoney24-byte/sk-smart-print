import { Suspense } from "react";
import AdminRequest from "@/components/AdminRequest";

export default function AdminRequestPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-3 py-5 sm:px-6">
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <AdminRequest />
      </Suspense>
    </main>
  );
}
