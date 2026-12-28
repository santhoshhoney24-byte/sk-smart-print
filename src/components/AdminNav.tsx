"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";

export default function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const tab = (href: string, icon: string, label: string, active: boolean) => (
    <Link
      href={href}
      className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all sm:text-sm md:flex-none ${
        active ? "bg-gold text-navy shadow" : "text-slate-200 hover:text-white"
      }`}
    >
      <i className={`fa-solid ${icon}`}></i>
      <span>{label}</span>
    </Link>
  );

  return (
    <SiteHeader>
      <div className="flex w-full rounded-xl border border-slate-700 bg-slate-800 p-1 md:w-auto">
        {tab("/admin", "fa-desktop", "Shop Dashboard", pathname === "/admin" || pathname.startsWith("/admin/requests"))}
        {tab("/admin/settings", "fa-gear", "Settings", pathname === "/admin/settings")}
      </div>
      <button
        onClick={logout}
        className="flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold transition hover:bg-slate-700"
      >
        <i className="fa-solid fa-right-from-bracket text-gold"></i>
        <span>Sign out</span>
      </button>
    </SiteHeader>
  );
}
