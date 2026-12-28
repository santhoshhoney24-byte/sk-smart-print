"use client";

import { useMemo } from "react";
import { buildSheets } from "@/lib/layout";
import type { PrintOptions } from "@/lib/options";
import type { LoadedDocument } from "@/lib/loadDocument";

/**
 * Print-only copy of the document at real paper size. Hidden on screen,
 * shown (alone) when the browser print dialog is open. Copies are produced by
 * repeating the sheets, collated.
 */
export default function PrintArea({ doc, options }: { doc: LoadedDocument; options: PrintOptions }) {
  const layout = useMemo(() => buildSheets(doc, options), [doc, options]);
  if ("error" in layout) return null;

  const { sheets, widthMm, heightMm, landscape } = layout;
  const per = options.pagesPerSheet;
  const cols = per === 1 ? 1 : per === 4 ? 2 : landscape ? 2 : 1;
  const rows = per === 1 ? 1 : per === 4 ? 2 : landscape ? 1 : 2;

  const all = Array.from({ length: options.copies }, () => sheets).flat();

  return (
    <div id="print-area" className="print-only">
      <style>{`@page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }`}</style>
      {all.map((sheet, i) => (
        <div
          key={i}
          style={{
            width: `${widthMm}mm`,
            height: `${heightMm}mm`,
            boxSizing: "border-box",
            padding: per === 1 ? "0" : "6mm",
            display: "grid",
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`,
            gap: "4mm",
            overflow: "hidden",
            breakAfter: "page",
            pageBreakAfter: "always",
            background: "#fff",
          }}
        >
          {sheet.map((p, j) => (
            <div key={j} style={{ minWidth: 0, minHeight: 0, display: "flex", alignItems: options.fit === "fit" ? "center" : "flex-start", justifyContent: options.fit === "fit" ? "center" : "flex-start", overflow: "hidden" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.src}
                alt=""
                style={
                  options.fit === "fit"
                    ? { maxWidth: "100%", maxHeight: "100%", objectFit: "contain", filter: options.colorMode === "bw" ? "grayscale(1)" : undefined }
                    : { width: "100%", height: "100%", objectFit: "cover", objectPosition: "left top", filter: options.colorMode === "bw" ? "grayscale(1)" : undefined }
                }
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
