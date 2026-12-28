"use client";

import { useEffect, useState } from "react";

type Intake = { paused: boolean; message: string | null };

export default function IntakeToggle() {
  const [intake, setIntake] = useState<Intake | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load settings"))))
      .then((d: Intake) => {
        setIntake(d);
        setMessage(d.message ?? "");
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  async function save(paused: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paused, message: message.trim() || null }),
      });
      if (!res.ok) throw new Error("Could not save");
      setIntake(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  if (!intake) return <p className="text-sm text-slate-500">{error ?? "Loading…"}</p>;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
      <div className="flex items-center justify-between gap-3 bg-navy px-5 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <span className={`live-dot h-2.5 w-2.5 rounded-full ${intake.paused ? "bg-red-400" : "bg-emerald-400"}`}></span>
          <h2 className="text-base font-extrabold">Incoming Requests</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${intake.paused ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
            {intake.paused ? "Paused" : "Open"}
          </span>
        </div>
        <button
          disabled={busy}
          onClick={() => save(!intake.paused)}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-extrabold text-white shadow disabled:opacity-50 ${intake.paused ? "bg-emerald-600 hover:bg-emerald-500" : "bg-red-600 hover:bg-red-500"}`}
        >
          <i className={`fa-solid ${intake.paused ? "fa-play" : "fa-pause"}`}></i>
          {intake.paused ? "Resume" : "Pause"}
        </button>
      </div>
      <div className="p-5">
        <label htmlFor="pause-msg" className="mb-1.5 block text-xs font-bold text-slate-600">
          Message shown to customers while paused
        </label>
        <input
          id="pause-msg"
          value={message}
          maxLength={200}
          onChange={(e) => setMessage(e.target.value)}
          onBlur={() => intake.paused && save(true)}
          placeholder="We are closed for today. Back at 9 AM."
          className="w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-semibold text-navy focus:border-royal focus:outline-none"
        />
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
    </section>
  );
}
