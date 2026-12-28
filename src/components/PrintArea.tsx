"use client";

import { useMemo } from "react";
import SheetView from "@/components/SheetView";
import { buildLayout, type DocSet } from "@/lib/layout";
import type { PrintOptions } from "@/lib/options";

/**
 * Print-only copy of the document at real paper size. Hidden on screen,
 * shown (alone) when the browser print dialog is open. Copies are produced by
 * repeating the sheets, collated.
 */
export default function PrintArea({ docs, options }: { docs: DocSet; options: PrintOptions }) {
  const layout = useMemo(() => buildLayout(docs, options), [docs, options]);
  if ("error" in layout) return null;

  const { sheets, widthMm, heightMm } = layout;
  const all = Array.from({ length: options.copies }, () => sheets).flat();

  return (
    <div id="print-area" className="print-only">
      <style>{`@page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }`}</style>
      {all.map((sheet, i) => (
        <div
          key={i}
          style={{
            position: "relative",
            width: `${widthMm}mm`,
            height: `${heightMm}mm`,
            overflow: "hidden",
            breakAfter: "page",
            pageBreakAfter: "always",
            background: "#fff",
          }}
        >
          <SheetView sheet={sheet} widthMm={widthMm} heightMm={heightMm} bw={options.colorMode === "bw"} unit="mm" />
        </div>
      ))}
    </div>
  );
}
