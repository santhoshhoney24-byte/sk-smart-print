"use client";

import { useState } from "react";

const input =
  "w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 text-sm font-semibold text-navy focus:border-royal focus:outline-none";
const label = "mb-1.5 block text-xs font-bold text-slate-600";

export default function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== repeat) return setMsg({ ok: false, text: "New passwords do not match" });
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current, next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not change password");
      setMsg({ ok: true, text: "Password changed. Other signed-in devices have been signed out." });
      setCurrent("");
      setNext("");
      setRepeat("");
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Could not change password" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
      <div className="bg-navy px-5 py-3.5 text-white">
        <h2 className="text-base font-extrabold"><i className="fa-solid fa-key mr-2 text-gold"></i>Change Password</h2>
      </div>
      <div className="space-y-4 p-5">
      <div>
        <label className={label} htmlFor="cur">Current password</label>
        <input id="cur" type="password" autoComplete="current-password" className={input} value={current} onChange={(e) => setCurrent(e.target.value)} required />
      </div>
      <div>
        <label className={label} htmlFor="new">New password (min 10 characters)</label>
        <input id="new" type="password" autoComplete="new-password" minLength={10} className={input} value={next} onChange={(e) => setNext(e.target.value)} required />
      </div>
      <div>
        <label className={label} htmlFor="rep">Repeat new password</label>
        <input id="rep" type="password" autoComplete="new-password" minLength={10} className={input} value={repeat} onChange={(e) => setRepeat(e.target.value)} required />
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>{msg.text}</p>}
      <button disabled={busy} className="rounded-xl bg-royal px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-blue-800 disabled:opacity-50">
        {busy ? "Saving…" : "Change password"}
      </button>
      </div>
    </form>
  );
}
