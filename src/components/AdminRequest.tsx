"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import PrintArea from "@/components/PrintArea";
import PrintPreview from "@/components/PrintPreview";
import StatusBadge from "@/components/StatusBadge";
import { loadDocument, type LoadedDocument } from "@/lib/loadDocument";
import { PAPER_SIZES, PRINT_TYPE_INFO, withDefaults } from "@/lib/options";
import type { PrintRequestDTO, RequestStatus } from "@/lib/types";


export default function AdminRequest() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [req, setReq] = useState<PrintRequestDTO | null>(null);
  const [doc, setDoc] = useState<LoadedDocument | null>(null);
  const [backDoc, setBackDoc] = useState<LoadedDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  // Load the request, then its file (via our authenticated-by-server route).
  useEffect(() => {
    const signal = { cancelled: false };
    const loaded: LoadedDocument[] = [];
    (async () => {
      try {
        const res = await fetch(`/api/admin/requests/${id}`, { cache: "no-store" });
        if (!res.ok) throw new Error(res.status === 404 ? "Request not found" : "Failed to load request");
        const data: PrintRequestDTO = await res.json();
        if (signal.cancelled) return;
        setReq(data);

        const loadFile = async (side: "front" | "back", meta: PrintRequestDTO["file"]) => {
          const res = await fetch(`/api/admin/requests/${id}/file${side === "back" ? "?side=back" : ""}`, { cache: "no-store" });
          if (!res.ok) throw new Error("The uploaded file is no longer available");
          const file = new File([await res.blob()], meta.originalName, { type: meta.mimeType });
          // Higher resolution than the customer preview: this is what gets printed.
          return loadDocument(file, { scale: 2, signal });
        };

        const d = await loadFile("front", data.file);
        if (signal.cancelled) return d.dispose();
        loaded.push(d);
        const bd = data.backFile ? await loadFile("back", data.backFile) : null;
        if (bd) loaded.push(bd);
        if (signal.cancelled) return loaded.forEach((x) => x.dispose());
        setDoc(d);
        setBackDoc(bd);
      } catch (e) {
        if (!signal.cancelled) {
          const msg = e instanceof Error ? e.message : "Failed to load";
          setError((prev) => prev ?? msg);
          setDocError(msg);
        }
      }
    })();
    return () => {
      signal.cancelled = true;
      loaded.forEach((x) => x.dispose());
    };
  }, [id]);

  const docs = useMemo(() => ({ main: doc, back: backDoc }), [doc, backDoc]);

  const setStatus = useCallback(
    async (status: RequestStatus, rejectReason?: string) => {
      const res = await fetch(`/api/admin/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, rejectReason: rejectReason ?? null }),
      });
      if (!res.ok) throw new Error("Could not update the request");
      setReq((r) => (r ? { ...r, status, rejectReason: rejectReason ?? r.rejectReason } : r));
    },
    [id],
  );

  async function printNow() {
    setBusy(true);
    try {
      // Make sure every page image is decoded before the dialog opens.
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("#print-area img"));
      await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
      window.print(); // opens the browser's print dialog; blocks until closed
    } finally {
      setBusy(false);
    }
  }

  async function acceptAndPrint() {
    setBusy(true);
    try {
      if (req?.status === "pending") await setStatus("accepted");
      await printNow();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
      setBusy(false);
    }
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this request and its file permanently?")) return;
    await run(async () => {
      const res = await fetch(`/api/admin/requests/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete");
      router.push("/admin");
    });
  }

  if (!req) {
    return <p className="text-sm text-slate-500">{error ?? "Loading…"}</p>;
  }

  const o = withDefaults(req.options);
  const typeInfo = PRINT_TYPE_INFO[o.printType];
  const paperLabel = o.printType === "passport" ? `Set of ${o.passportCount} photos` : PAPER_SIZES[o.paperSize].label;
  const plainDoc = o.printType === "document" && !o.frontBack;
  const checklist = [
    "Choose your printer",
    `Paper size: ${paperLabel} (the page already requests it${o.printType === "photo" || o.printType === "idcard" ? " - load matching paper" : ""})`,
    `Copies: leave at 1 (${o.copies} ${o.copies === 1 ? "copy is" : "copies are"} already in the document)`,
    "Margins: None - Scale: 100%",
    ...(plainDoc ? [o.sides === "double" ? "Two-sided: ON (long-edge)" : "Two-sided: OFF"] : []),
    o.colorMode === "color" ? "Colour: Colour" : "Colour: Black & white is applied already",
  ];

  const sel = "rounded px-2 py-0.5 text-[11px] font-bold";
  return (
    <div className="overflow-hidden rounded-2xl border-2 border-gold bg-white shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 bg-navy px-5 py-3.5 text-white">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-gold px-2.5 py-1 font-mono text-sm font-extrabold text-navy">{req.token}</div>
          <div>
            <h1 className="text-base font-extrabold leading-tight">Print Preview &amp; Verification</h1>
            <p className="text-xs text-slate-300">
              {req.customer.name} • {new Date(req.createdAt).toLocaleString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={req.status} />
          <Link href="/admin" aria-label="Back to queue"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-white transition hover:bg-red-600">
            <i className="fa-solid fa-xmark text-lg"></i>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 bg-slate-100 p-4 sm:p-5 lg:grid-cols-12">
        {/* Left: preview */}
        <div className="flex flex-col lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-600">
              <i className="fa-solid fa-eye mr-1 text-royal"></i> Print Layout Preview
            </span>
            <span className="rounded bg-royal/10 px-2 py-0.5 text-[11px] font-bold text-royal">
              {typeInfo.label}{o.frontBack ? " • Front & Back" : ""}
            </span>
          </div>
          <div className="min-h-[260px] flex-1 overflow-auto rounded-xl border-2 border-slate-300 bg-white p-4 shadow-inner">
            {!doc && !docError && <p className="py-16 text-center text-sm text-slate-500">Loading file…</p>}
            {docError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{docError}</p>}
            {doc && <PrintPreview docs={docs} options={o} />}
          </div>
        </div>

        {/* Right: details + actions */}
        <div className="flex flex-col gap-3 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 border-b pb-2 text-sm font-bold text-navy">Verify Job Details</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-slate-500">Customer</dt><dd className="font-bold text-navy">{req.customer.name}</dd>
              <dt className="text-slate-500">Phone</dt><dd><a className="font-bold text-royal" href={`tel:${req.customer.phone}`}>{req.customer.phone}</a></dd>
              <dt className="text-slate-500">Print type</dt><dd className="font-bold text-royal"><i className={`fa-solid ${typeInfo.icon} mr-1.5`}></i>{typeInfo.label}{o.frontBack ? " (Front & Back)" : ""}</dd>
              <dt className="text-slate-500">{req.backFile ? "Front" : "File"}</dt><dd className="break-all font-semibold">{req.file.originalName} <span className="font-normal text-slate-500">({(req.file.sizeBytes / 1024 / 1024).toFixed(2)} MB{req.file.pageCount ? `, ${req.file.pageCount} pages` : ""})</span></dd>
              {req.backFile && (<><dt className="text-slate-500">Back</dt><dd className="break-all font-semibold">{req.backFile.originalName} <span className="font-normal text-slate-500">({(req.backFile.sizeBytes / 1024 / 1024).toFixed(2)} MB)</span></dd></>)}
              <dt className="text-slate-500">Color</dt><dd><span className={`${sel} ${o.colorMode === "color" ? "bg-pink-100 text-pink-700" : "bg-slate-200 text-slate-800"}`}>{o.colorMode === "color" ? "Color" : "B&W"}</span></dd>
              <dt className="text-slate-500">Copies</dt><dd className="font-extrabold text-navy">{o.copies}</dd>
              <dt className="text-slate-500">{o.printType === "passport" ? "Pack" : "Paper"}</dt><dd className="font-semibold">{paperLabel}{o.printType !== "passport" && <> • <span className="capitalize">{o.orientation}</span></>}</dd>
              {plainDoc && (
                <>
                  <dt className="text-slate-500">Sides</dt><dd className="font-semibold">{o.sides === "double" ? "Double-sided" : "Single-sided"}</dd>
                  <dt className="text-slate-500">Layout</dt><dd className="font-semibold">{o.pagesPerSheet} per sheet • {o.fit === "fit" ? "Fit to page" : "Fill page"}</dd>
                  <dt className="text-slate-500">Pages</dt><dd className="font-semibold">{o.pageRange ?? "All"}</dd>
                </>
              )}
              {req.rejectReason && (<><dt className="text-slate-500">Reason</dt><dd className="font-semibold text-red-700">{req.rejectReason}</dd></>)}
            </dl>
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
              <strong className="block text-[11px] uppercase text-amber-700">Customer Note:</strong>
              {o.notes ?? "—"}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-sm font-bold text-navy"><i className="fa-solid fa-print mr-1.5 text-royal"></i>In the print dialog</h2>
            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700 sm:text-sm">
              {checklist.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </div>

          {error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

          {/* Actions */}
          <div className="mt-auto flex flex-col gap-2">
            {req.status === "pending" && !rejecting && (
              <>
                <button disabled={busy || !doc} onClick={acceptAndPrint}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 sm:text-base">
                  <i className="fa-solid fa-print"></i><span>Accept &amp; Print Now</span>
                </button>
                <button disabled={busy} onClick={() => setRejecting(true)}
                  className="rounded-xl border border-red-300 bg-white px-3 py-2.5 text-xs font-bold text-red-700 transition hover:bg-red-50">
                  <i className="fa-solid fa-ban mr-1.5"></i>Reject
                </button>
              </>
            )}

            {rejecting && (
              <div className="space-y-2 rounded-xl border border-red-200 bg-white p-3">
                <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={300}
                  placeholder="Reason (optional, e.g. file unreadable)"
                  className="w-full rounded-lg border-2 border-slate-200 p-2 text-sm focus:border-royal focus:outline-none" />
                <div className="grid grid-cols-2 gap-2">
                  <button disabled={busy} onClick={() => run(async () => { await setStatus("rejected", reason); setRejecting(false); })}
                    className="rounded-xl bg-red-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-red-500">Confirm reject</button>
                  <button onClick={() => setRejecting(false)}
                    className="rounded-xl bg-slate-200 px-3 py-2.5 text-xs font-bold text-navy hover:bg-slate-300">Cancel</button>
                </div>
              </div>
            )}

            {req.status === "accepted" && (
              <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
                <p className="text-sm font-bold text-blue-900">Did it print correctly?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button disabled={busy} onClick={() => run(() => setStatus("printed"))}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-royal px-3 py-2.5 text-xs font-bold text-white transition hover:bg-blue-800">
                    <i className="fa-solid fa-check-double"></i> Mark Printed
                  </button>
                  <button disabled={busy || !doc} onClick={() => run(printNow)}
                    className="rounded-xl bg-slate-200 px-3 py-2.5 text-xs font-bold text-navy transition hover:bg-slate-300">
                    <i className="fa-solid fa-rotate-right mr-1.5"></i>Print again
                  </button>
                </div>
              </div>
            )}

            {(req.status === "printed" || req.status === "rejected") && (
              <div className="grid grid-cols-2 gap-2">
                {req.status === "printed" ? (
                  <button disabled={busy || !doc} onClick={() => run(printNow)}
                    className="rounded-xl bg-royal px-3 py-2.5 text-xs font-bold text-white transition hover:bg-blue-800">
                    <i className="fa-solid fa-print mr-1.5"></i>Print again
                  </button>
                ) : <span />}
                <button disabled={busy} onClick={() => run(() => setStatus("pending"))}
                  className="rounded-xl bg-slate-200 px-3 py-2.5 text-xs font-bold text-navy transition hover:bg-slate-300">
                  Move back to pending
                </button>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <Link href="/admin" className="text-xs font-bold text-royal hover:underline">← All requests</Link>
              <button disabled={busy} onClick={remove} className="text-xs font-bold text-red-600 hover:underline">
                <i className="fa-solid fa-trash mr-1"></i>Delete request &amp; file
              </button>
            </div>
          </div>
        </div>
      </div>

      {doc && <PrintArea docs={docs} options={o} />}
    </div>
  );
}
