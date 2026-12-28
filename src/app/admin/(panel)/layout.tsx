import { Suspense } from "react";
import AdminNav from "@/components/AdminNav";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <AdminNav />
      </Suspense>
      {children}
    </>
  );
}
