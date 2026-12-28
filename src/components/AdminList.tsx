"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import IntakeCard from "@/components/IntakeCard";
import StatusBadge from "@/components/StatusBadge";
import { PRINT_TYPE_INFO, PAPER_SIZES, withDefaults } from "@/lib/options";
import type { PrintRequestDTO, RequestStatus } from "@/lib/types";

type Counts = { pending: number; accepted: number; printed: number; rejected: number; printedToday: number; total: number };

const TABS: { key: RequestStatus | "all"; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "accepted", label: "Printing" },
  { key: "printed", label: "Printed" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];

const POLL_MS = 8000;

function Stat({ label, value, tone, icon }: { label: string; value: number; tone: string; icon: string }) {
  const tones: Record<string, [string, string]> = {
    royal: ["text-royal", "bg-blue-100 text-royal"],
    emerald: ["text-emerald-600", "bg-emerald-100 text-emerald-600"],
    navy: ["text-navy", "bg-slate-100 text-navy"],
  };
  const [num, chip] = tones[tone];
  return (
    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div>
        <p className="text-xs font-bold uppercase text-slate-500">{label}</p>
        <p className={`mt-1 text-2xl font-extrabold ${num}`}>{value}</p>
      </div>
      <div className={`flex h-11 w-11 items-center justify-center rounded-xl text-lg ${chip}`}>
        <i className={`fa-solid ${icon}`}></i>
      </div>
    </div>
  );
}

export default function AdminList() {
  const router = useRouter();
  const [tab, setTab] = useState<RequestStatus | "all">("pending");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PrintRequestDTO[] | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (tab !== "all") params.set("status", tab);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/requests?${params}`, { cache: "no-store" });
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to load");
      const data = await res.json();
      setItems(data.items);
      setCounts(data.counts);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, [tab, q, router]);

  // Load on change (debounced for typing) and poll for new requests.
  useEffect(() => {
    const t = setTimeout(load, 250);
    const i = setInterval(load, POLL_MS);
    return () => {
      clearTimeout(t);
      clearInterval(i);
    };
  }, [load]);

  const waiting = (counts?.pending ?? 0) + (counts?.accepted ?? 0);

  return (
    <div>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pending Jobs" value={waiting} tone="royal" icon="fa-clock" />
        <Stat label="Printed Today" value={counts?.printedToday ?? 0} tone="emerald" icon="fa-circle-check" />
        <Stat label="Total Queue" value={counts?.total ?? 0} tone="navy" icon="fa-layer-group" />
        <IntakeCard />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-navy px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="live-dot h-2.5 w-2.5 rounded-full bg-emerald-400"></span>
            <h2 className="text-base font-extrabold sm:text-lg">Live Print Queue</h2>
            <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-xs font-semibold text-gold">
              Auto refresh ON
            </span>
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search token, name or phone"
            className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs text-white placeholder-slate-400 outline-none focus:border-gold sm:w-64"
          />
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                tab === t.key
                  ? "bg-royal text-white shadow"
                  : "border border-slate-300 bg-white text-slate-700 hover:border-royal"
              }`}
            >
              {t.label}
              {counts && t.key !== "all" && (
                <span className={`ml-1.5 ${tab === t.key ? "text-gold" : "text-slate-400"}`}>
                  {counts[t.key as RequestStatus]}
                </span>
              )}
            </button>
          ))}
        </div>

        {error && <p className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-600">
                <th className="px-4 py-3">Token</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Print Type</th>
                <th className="px-4 py-3">Size / Mode</th>
                <th className="px-4 py-3">Copies</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {items?.map((r) => {
                const o = withDefaults(r.options);
                const info = PRINT_TYPE_INFO[o.printType];
                return (
                <tr key={r._id} className="transition hover:bg-blue-50/40">
                  <td className="px-4 py-3 font-extrabold text-royal">{r.token}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-navy">{r.customer.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {r.customer.phone} • {new Date(r.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                    </div>
                  </td>
                  <td className="max-w-[220px] px-4 py-3">
                    <div className="font-semibold text-slate-700">{info.label}{o.frontBack ? " (Front & Back)" : ""}</div>
                    <div className="truncate text-[11px] text-slate-500">{r.file.originalName}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${o.colorMode === "color" ? "bg-pink-100 text-pink-700" : "bg-slate-200 text-slate-800"}`}>
                        {o.colorMode === "color" ? "Color" : "B&W"}
                      </span>
                      <span className="text-xs font-medium text-slate-600">
                        {o.printType === "passport" ? `Set of ${o.passportCount}` : PAPER_SIZES[o.paperSize].label}{o.printType === "document" && !o.frontBack && o.sides === "double" ? " • 2-sided" : ""}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-extrabold text-navy">{o.copies}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/requests/${r._id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-royal px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-800"
                    >
                      <i className="fa-solid fa-eye text-gold"></i> Preview &amp; Print
                    </Link>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!items && !error && <p className="py-10 text-center text-sm text-slate-500">Loading…</p>}
        {items && items.length === 0 && (
          <div className="py-12 text-center text-slate-400">
            <i className="fa-solid fa-inbox mb-2 text-4xl"></i>
            <p className="text-sm font-semibold">No print jobs here yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
