"use client";

import { ACCEPTED_TYPES } from "@/lib/options";
import type { FileSlot } from "@/lib/useFileDoc";

type Props = {
  slot: FileSlot;
  title: string;
  hint: string;
  icon: string;
  tone: "royal" | "gold";
  compact?: boolean;
};

const tones = {
  royal: { border: "border-royal/60 hover:bg-blue-50/50", chip: "bg-royal/10 text-royal" },
  gold: { border: "border-goldDark/70 hover:bg-amber-50/50", chip: "bg-amber-100 text-goldDark" },
};

/** A dashed drop area that shows a thumbnail once a file is chosen. */
export default function UploadZone({ slot, title, hint, icon, tone, compact }: Props) {
  const t = tones[tone];
  const { file, doc, loading, error, pick } = slot;

  return (
    <div>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files[0]);
        }}
        className={`block cursor-pointer rounded-2xl border-2 border-dashed bg-white text-center transition ${t.border} ${
          compact ? "p-4" : "p-6"
        }`}
      >
        <input
          type="file"
          className="hidden"
          accept={ACCEPTED_TYPES.join(",")}
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = ""; // allow picking the same file again
          }}
        />
        {file && doc ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={doc.pages[0].src}
              alt="preview"
              className="mx-auto mb-1.5 max-h-28 rounded-lg border border-slate-200 object-contain shadow"
            />
            <p className="truncate px-2 text-xs font-bold text-emerald-700">
              <i className="fa-solid fa-circle-check mr-1"></i>
              {file.name}
            </p>
            <p className="text-[10px] text-slate-500">
              {(file.size / 1024 / 1024).toFixed(2)} MB
              {doc.pages.length > 1 ? ` • ${doc.pages.length} pages` : ""} • tap to change
            </p>
          </>
        ) : (
          <>
            <div
              className={`mx-auto mb-2 flex items-center justify-center rounded-full ${t.chip} ${
                compact ? "h-10 w-10" : "h-12 w-12"
              }`}
            >
              <i className={`fa-solid ${loading ? "fa-spinner fa-spin" : icon} ${compact ? "text-xl" : "text-2xl"}`}></i>
            </div>
            <p className={`font-bold text-navy ${compact ? "text-xs sm:text-sm" : "text-sm"}`}>{title}</p>
            <p className={`mt-0.5 text-slate-500 ${compact ? "text-[11px]" : "text-xs"}`}>{hint}</p>
          </>
        )}
      </label>
      {error && <p className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
    </div>
  );
}
