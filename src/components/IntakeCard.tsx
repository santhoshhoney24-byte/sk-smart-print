"use client";

import { useEffect, useState } from "react";

/** Compact pause/resume card (matches the "Customer QR" card slot in the dashboard). */
export default function IntakeCard() {
  const [intake, setIntake] = useState<{ paused: boolean; message: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setIntake(d))
      .catch(() => {});
  }, []);

  async function toggle() {
    if (!intake) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paused: !intake.paused, message: intake.message }),
      });
      if (res.ok) setIntake(await res.json());
    } finally {
      setBusy(false);
    }
  }

  const paused = intake?.paused ?? false;
  return (
    <button
      onClick={toggle}
      disabled={busy || !intake}
      className="flex items-center justify-between rounded-2xl border-b-4 border-gold bg-gradient-to-br from-royal to-navy p-4 text-left text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
    >
      <div>
        <p className="text-xs font-bold uppercase text-gold">Incoming Requests</p>
        <p className="mt-1 text-sm font-extrabold">{paused ? "Paused — tap to resume" : "Open — tap to pause"}</p>
      </div>
      <div className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl ${paused ? "bg-red-500 text-white" : "bg-gold text-navy"}`}>
        <i className={`fa-solid ${paused ? "fa-play" : "fa-pause"}`}></i>
      </div>
    </button>
  );
}
