"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { upload, uploadPresigned } from "@vercel/blob/client";
import PrintPreview from "@/components/PrintPreview";
import UploadZone from "@/components/UploadZone";
import { buildLayout } from "@/lib/layout";
import {
  DEFAULT_OPTIONS,
  PAPER_BY_TYPE,
  PAPER_LABEL,
  PASSPORT_COUNTS,
  PRINT_TYPES,
  PRINT_TYPE_INFO,
  typeDefaults,
  type PrintOptions,
  type PrintType,
} from "@/lib/options";
import { useFileDoc } from "@/lib/useFileDoc";

const label = "mb-1.5 block text-xs font-bold text-slate-600";
const field =
  "w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-navy focus:border-royal focus:outline-none disabled:bg-slate-50 disabled:opacity-60";

function StepTitle({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-royal text-xs font-bold text-white">
        {n}
      </span>
      <h3 className="text-sm font-bold text-navy sm:text-base">{children}</h3>
    </div>
  );
}

export default function UploadForm() {
  const router = useRouter();
  const main = useFileDoc();
  const back = useFileDoc();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [options, setOptions] = useState<PrintOptions>(DEFAULT_OPTIONS);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [intake, setIntake] = useState<{ accepting: boolean; message: string | null }>({
    accepting: true,
    message: null,
  });
  const [blobMode, setBlobMode] = useState<"token" | "presigned">("token");
  const [website, setWebsite] = useState(""); // honeypot

  useEffect(() => {
    fetch("/api/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setIntake(d);
        if (d.blobMode) setBlobMode(d.blobMode);
      })
      .catch(() => {});
  }, []);

  const set = <K extends keyof PrintOptions>(key: K, value: PrintOptions[K]) =>
    setOptions((o) => ({ ...o, [key]: value }));

  function selectType(type: PrintType) {
    setOptions((o) => ({ ...o, ...typeDefaults(type) }));
    if (!typeDefaults(type).frontBack) back.clear();
  }

  function toggleFrontBack(on: boolean) {
    set("frontBack", on);
    if (!on) back.clear();
  }

  const type = options.printType;
  const isDoc = type === "document";
  const plainDoc = isDoc && !options.frontBack;
  const docs = useMemo(() => ({ main: main.doc, back: options.frontBack ? back.doc : null }), [main.doc, back.doc, options.frontBack]);

  const layout = useMemo(() => (main.doc ? buildLayout(docs, options) : null), [docs, options, main.doc]);
  // Show layout problems (bad page range) but not "upload the back side" while the customer is still choosing files.
  const layoutError = layout && "error" in layout && !/back side/i.test(layout.error) ? layout.error : null;

  const loading = main.loading || back.loading;
  const filesReady = !!main.doc && (!options.frontBack || !!back.doc);
  const canSubmit =
    intake.accepting &&
    filesReady &&
    !loading &&
    !submitting &&
    !layoutError &&
    name.trim().length >= 2 &&
    phone.trim().length >= 7;

  async function uploadOne(file: File) {
    const doUpload = blobMode === "presigned" ? uploadPresigned : upload;
    const blob = await doUpload(file.name, file, { access: "private", handleUploadUrl: "/api/upload" });
    return {
      url: blob.url,
      pathname: blob.pathname,
      originalName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      pageCount: file.type === "application/pdf" ? (file === main.file ? main.doc?.pages.length : back.doc?.pages.length) ?? null : null,
    };
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!main.file || !canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const file = await uploadOne(main.file);
      const backFile = options.frontBack && back.file ? await uploadOne(back.file) : null;

      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ website, customer: { name, phone }, file, backFile, options }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not send your request");
      router.push(`/submitted/${data.token}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  const isPdf = main.file?.type === "application/pdf";
  const showBadge = layout && !("error" in layout);

  return (
    <section className="mx-auto max-w-2xl">
      {/* Shop banner */}
      <div className="mb-5 rounded-2xl border-b-4 border-gold bg-gradient-to-br from-royal via-blue-900 to-navy p-5 text-white shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-gold">
              <span className={`live-dot h-2 w-2 rounded-full ${intake.accepting ? "bg-emerald-400" : "bg-red-400"}`}></span>
              {intake.accepting ? "Online Upload Active" : "Uploads Paused"}
            </span>
            <h2 className="text-xl font-extrabold leading-tight sm:text-2xl">SK SERVICE CENTRE</h2>
            <p className="mt-1 text-sm font-semibold text-gold sm:text-base">ஆவணங்களை எளிதாக பதிவேற்றம் செய்யவும்</p>
            <p className="mt-1.5 text-xs text-slate-300">
              <i className="fa-solid fa-location-dot mr-1 text-gold"></i>
              Peravurani Main Road, அத்தாணி, Aranthangi Taluk, Pudukkottai Dist.
            </p>
          </div>
          <div className="hidden h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 sm:flex">
            <i className="fa-solid fa-print text-2xl text-gold"></i>
          </div>
        </div>
      </div>

      {!intake.accepting && (
        <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          <i className="fa-solid fa-circle-pause mr-2 text-goldDark"></i>
          {intake.message}
        </p>
      )}

      <form onSubmit={onSubmit} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />

        {/* Step 1: Print type */}
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <StepTitle n={1}>Select Print Type / பிரிண்ட் வகையைத் தேர்ந்தெடுக்கவும்</StepTitle>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {PRINT_TYPES.map((t) => {
              const info = PRINT_TYPE_INFO[t];
              const active = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => selectType(t)}
                  className={`rounded-xl border-2 p-3 text-center transition ${
                    active
                      ? "border-royal bg-blue-50 text-royal shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-royal"
                  }`}
                >
                  <i className={`fa-solid ${info.icon} mb-1.5 text-2xl`}></i>
                  <div className="text-xs font-bold sm:text-sm">{info.label}</div>
                  <div className={`mt-0.5 text-[10px] ${active ? "text-slate-600" : "text-slate-500"}`}>{info.tamil}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Upload */}
        <div className="border-b border-slate-100 bg-slate-50/60 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-royal text-xs font-bold text-white">2</span>
              <h3 className="text-sm font-bold text-navy sm:text-base">Upload File / பதிவேற்றம் செய்யவும்</h3>
            </div>
            {(type === "document" || type === "idcard") && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 shadow-sm">
                <input
                  type="checkbox"
                  checked={options.frontBack}
                  onChange={(e) => toggleFrontBack(e.target.checked)}
                  className="h-4 w-4 rounded accent-royal"
                />
                <span className="text-xs font-bold text-navy">Front &amp; Back / முன் &amp; பின்</span>
              </label>
            )}
          </div>

          {options.frontBack ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <UploadZone slot={main} compact tone="royal" icon="fa-address-card"
                title="Front Side / முன்பக்கம்" hint="Tap to select front image/PDF" />
              <UploadZone slot={back} compact tone="gold" icon="fa-credit-card"
                title="Back Side / பின்பக்கம்" hint="Tap to select back image/PDF" />
            </div>
          ) : (
            <UploadZone slot={main} tone="royal" icon="fa-cloud-arrow-up"
              title="Tap to Upload Document / Photo" hint="PDF, JPG, PNG, WEBP supported • up to 25 MB" />
          )}
          <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
            <i className="fa-solid fa-circle-info text-royal"></i>
            <span>Tip: For Aadhaar / PAN / Voter ID, select &quot;ID Card&quot; for auto Front &amp; Back layout.</span>
          </p>
        </div>

        {/* Step 3: Print settings */}
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <StepTitle n={3}>Print Settings / பிரிண்ட் அமைப்புகள்</StepTitle>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className={label}>Color Mode / நிறம்</span>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => set("colorMode", "bw")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2.5 text-xs font-bold transition ${
                    options.colorMode === "bw" ? "border-navy bg-navy text-white" : "border-slate-200 bg-white text-slate-700"
                  }`}>
                  <i className="fa-solid fa-circle-half-stroke"></i> Black &amp; White
                </button>
                <button type="button" onClick={() => set("colorMode", "color")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2.5 text-xs font-bold transition ${
                    options.colorMode === "color" ? "border-royal bg-royal text-white" : "border-slate-200 bg-white text-slate-700"
                  }`}>
                  <i className="fa-solid fa-palette text-pink-500"></i> Color Print
                </button>
              </div>
            </div>

            {type === "passport" ? (
              <div>
                <label className={label} htmlFor="pack">Passport Photo Pack / எண்ணிக்கை</label>
                <select id="pack" className={field} value={options.passportCount}
                  onChange={(e) => set("passportCount", Number(e.target.value) as PrintOptions["passportCount"])}>
                  {PASSPORT_COUNTS.map((n) => (
                    <option key={n} value={n}>Set of {n} Photos</option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className={label} htmlFor="paper">{PAPER_LABEL[type]}</label>
                <select id="paper" className={field} value={options.paperSize}
                  onChange={(e) => set("paperSize", e.target.value as PrintOptions["paperSize"])}>
                  {PAPER_BY_TYPE[type].map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <span className={label}>Copies / நகல்கள்</span>
              <div className="flex items-center overflow-hidden rounded-xl border-2 border-slate-200 bg-white">
                <button type="button" aria-label="Fewer copies" onClick={() => set("copies", Math.max(1, options.copies - 1))}
                  className="h-10 w-11 bg-slate-100 text-lg font-extrabold text-navy transition hover:bg-slate-200">−</button>
                <input type="number" min={1} max={99} aria-label="Copies" value={options.copies}
                  onChange={(e) => set("copies", Math.min(99, Math.max(1, Math.floor(Number(e.target.value)) || 1)))}
                  className="min-w-0 flex-1 text-center text-base font-extrabold text-navy focus:outline-none" />
                <button type="button" aria-label="More copies" onClick={() => set("copies", Math.min(99, options.copies + 1))}
                  className="h-10 w-11 bg-slate-100 text-lg font-extrabold text-navy transition hover:bg-slate-200">+</button>
              </div>
            </div>

            {type !== "passport" && (
              <div>
                <label className={label} htmlFor="orientation">Orientation</label>
                <select id="orientation" className={field} value={options.orientation}
                  onChange={(e) => set("orientation", e.target.value as PrintOptions["orientation"])}>
                  <option value="auto">Automatic</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>
            )}

            {plainDoc && (
              <>
                <div>
                  <label className={label} htmlFor="sides">Sides</label>
                  <select id="sides" className={field} value={options.sides}
                    onChange={(e) => set("sides", e.target.value as PrintOptions["sides"])}>
                    <option value="single">Single-sided</option>
                    <option value="double">Double-sided</option>
                  </select>
                </div>
                <div>
                  <label className={label} htmlFor="pps">Pages per Sheet</label>
                  <select id="pps" className={field} value={options.pagesPerSheet}
                    onChange={(e) => set("pagesPerSheet", Number(e.target.value) as PrintOptions["pagesPerSheet"])}>
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={4}>4</option>
                  </select>
                </div>
              </>
            )}

            {type !== "passport" && (
              <div>
                <label className={label} htmlFor="fit">Scaling</label>
                <select id="fit" className={field} value={options.fit}
                  onChange={(e) => set("fit", e.target.value as PrintOptions["fit"])}>
                  <option value="fit">Fit to page</option>
                  <option value="actual">Fill page (crop edges)</option>
                </select>
              </div>
            )}

            {plainDoc && (
              <div>
                <label className={label} htmlFor="range">Pages (Optional)</label>
                <input id="range" className={field} placeholder="e.g. 1-3, 5" value={options.pageRange ?? ""}
                  onChange={(e) => set("pageRange", e.target.value || null)} disabled={!isPdf} />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className={label} htmlFor="notes">Notes (Optional) / குறிப்பு</label>
              <input id="notes" maxLength={500} className={field} value={options.notes ?? ""}
                onChange={(e) => set("notes", e.target.value || null)} placeholder="e.g., Urgent, Laminate pannanum" />
            </div>

            <div>
              <label className={label} htmlFor="name">Your Name / பெயர்</label>
              <input id="name" className={field} value={name} onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Karthik" autoComplete="name" required minLength={2} maxLength={80} />
            </div>
            <div>
              <label className={label} htmlFor="phone">Mobile Number / எண்</label>
              <input id="phone" className={field} value={phone} onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g., 98765 43210" inputMode="tel" autoComplete="tel" required />
            </div>
          </div>
          {layoutError && <p className="mt-3 text-sm font-semibold text-red-600">{layoutError}</p>}
        </div>

        {/* Preview */}
        <div className="border-b border-slate-100 bg-slate-100 p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-600">
              <i className="fa-solid fa-eye mr-1 text-royal"></i> Print Layout Preview
            </span>
            {showBadge && (
              <span className="rounded bg-royal/10 px-2 py-0.5 text-[11px] font-bold text-royal">{layout.badge}</span>
            )}
          </div>
          <div className="min-h-[160px] rounded-xl border-2 border-slate-300 bg-white p-4 shadow-inner">
            {loading && <p className="py-10 text-center text-sm text-slate-500">Preparing preview…</p>}
            {!loading && !main.doc && (
              <div className="py-8 text-center text-slate-400">
                <i className="fa-solid fa-image mb-2 text-3xl"></i>
                <p className="text-sm font-semibold">Upload a file to see how it will be printed.</p>
              </div>
            )}
            {!loading && main.doc && options.frontBack && !back.doc && (
              <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                Now upload the back side to see the full layout.
              </p>
            )}
            {!loading && main.doc && (!options.frontBack || back.doc) && <PrintPreview docs={docs} options={options} />}
          </div>
        </div>

        {/* Submit */}
        <div className="bg-slate-50 p-4 sm:p-5">
          {submitError && (
            <p className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{submitError}</p>
          )}
          <button type="submit" disabled={!canSubmit}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-gradient-to-r from-gold via-amber-400 to-gold px-6 py-3.5 text-base font-extrabold text-navy shadow-lg transition hover:brightness-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 sm:text-lg">
            <i className={`fa-solid ${submitting ? "fa-spinner fa-spin" : "fa-paper-plane"}`}></i>
            <span>{submitting ? "Sending…" : "OK & Send to Print / பிரிண்ட் அனுப்பவும்"}</span>
          </button>
          <p className="mt-2 text-center text-[11px] text-slate-500">
            Your request appears instantly on the SK SERVICE CENTRE counter screen.
          </p>
        </div>
      </form>
    </section>
  );
}
