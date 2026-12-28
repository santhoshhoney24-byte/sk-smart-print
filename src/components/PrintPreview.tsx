"use client";

import { useMemo } from "react";
import SheetView from "@/components/SheetView";
import { buildLayout, type DocSet } from "@/lib/layout";
import type { PrintOptions } from "@/lib/options";

/**
 * Shows the sheets of paper as they will come out of the printer, for any
 * print type (document, ID card, photo, passport photos).
 */
export default function PrintPreview({ docs, options }: { docs: DocSet; options: PrintOptions }) {
  const layout = useMemo(() => buildLayout(docs, options), [docs, options]);

  if ("error" in layout) {
    return <p className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{layout.error}</p>;
  }
  const { sheets, widthMm, heightMm, landscape, paperLabel } = layout;
  const bw = options.colorMode === "bw";

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        {sheets.length} sheet{sheets.length === 1 ? "" : "s"} per copy • {options.copies} cop
        {options.copies === 1 ? "y" : "ies"} • {paperLabel} {landscape ? "landscape" : "portrait"} •{" "}
        {bw ? "Black & white" : "Colour"}
        {options.printType === "document" && !options.frontBack && (
          <> • {options.sides === "double" ? "Double-sided" : "Single-sided"}</>
        )}
      </p>

      <div className="max-h-[70vh] space-y-4 overflow-y-auto rounded-xl bg-slate-200 p-4">
        {sheets.map((sheet, i) => (
          <div
            key={i}
            className="relative mx-auto w-full max-w-md bg-white shadow-md"
            style={{ aspectRatio: `${widthMm} / ${heightMm}` }}
          >
            <SheetView sheet={sheet} widthMm={widthMm} heightMm={heightMm} bw={bw} unit="percent" />
          </div>
        ))}
      </div>
    </div>
  );
}
