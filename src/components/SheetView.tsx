import type { SheetLayout } from "@/lib/layout";

/**
 * Draws one sheet of paper. In "percent" mode (screen preview) positions scale
 * with the container; in "mm" mode (printing) they are exact paper sizes.
 */
export default function SheetView({
  sheet,
  widthMm,
  heightMm,
  bw,
  unit,
}: {
  sheet: SheetLayout;
  widthMm: number;
  heightMm: number;
  bw: boolean;
  unit: "percent" | "mm";
}) {
  const px = (v: number, total: number) => (unit === "percent" ? `${(v / total) * 100}%` : `${v}mm`);

  return (
    <>
      {sheet.items.map((it, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: px(it.x, widthMm),
            top: px(it.y, heightMm),
            width: px(it.w, widthMm),
            height: px(it.h, heightMm),
            boxSizing: "border-box",
            overflow: "hidden",
            outline: it.guide ? (unit === "mm" ? "0.2mm dashed #94a3b8" : "1px dashed #94a3b8") : undefined,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={it.src}
            alt=""
            style={{
              width: "100%",
              height: "100%",
              objectFit: it.cover ? "cover" : "contain",
              objectPosition: "center",
              filter: bw ? "grayscale(1)" : undefined,
              display: "block",
            }}
          />
        </div>
      ))}
    </>
  );
}
