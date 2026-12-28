"use client";

import { useMemo } from "react";
import type { PrintOptions } from "@/lib/options";
import { buildSheets } from "@/lib/layout";
import type { LoadedDocument } from "@/lib/loadDocument";

type Props = {
  doc: LoadedDocument;
  options: PrintOptions;
};

/**
 * Shows the sheets of paper as they will come out of the printer, using the
 * chosen paper size, orientation, pages-per-sheet, fit and colour mode.
 */
export default function PrintPreview({ doc, options }: Props) {
  const layout = useMemo(
    () => buildSheets(doc, options),
    [doc, options],
  );

  if ("error" in layout) {
    return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{layout.error}</p>;
  }
  const { sheets, landscape, paper, widthMm: w, heightMm: h } = layout;

  const grid =
    options.pagesPerSheet === 1
      ? "grid-cols-1"
      : options.pagesPerSheet === 2
        ? landscape
          ? "grid-cols-2"
          : "grid-rows-2"
        : "grid-cols-2 grid-rows-2";

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        {sheets.length} sheet{sheets.length === 1 ? "" : "s"} per copy ·{" "}
        {options.copies} cop{options.copies === 1 ? "y" : "ies"} ·{" "}
        {paper.label} {landscape ? "landscape" : "portrait"} ·{" "}
        {options.colorMode === "bw" ? "Black & white" : "Colour"} ·{" "}
        {options.sides === "double" ? "Double-sided" : "Single-sided"}
      </p>

      <div className="max-h-[70vh] space-y-4 overflow-y-auto rounded-xl bg-slate-200 p-4">
        {sheets.map((sheet, i) => (
          <div
            key={i}
            className={`mx-auto grid w-full max-w-md gap-1 bg-white p-2 shadow-md ${grid}`}
            style={{ aspectRatio: `${w} / ${h}` }}
          >
            {sheet.map((p, j) => (
              <div key={j} className="flex min-h-0 min-w-0 items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.src}
                  alt=""
                  className={
                    options.fit === "fit"
                      ? "max-h-full max-w-full object-contain"
                      : "h-full w-full object-cover object-left-top"
                  }
                  style={options.colorMode === "bw" ? { filter: "grayscale(1)" } : undefined}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
