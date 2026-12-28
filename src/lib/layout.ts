import { PAPER_SIZES, parsePageRange, type PrintOptions } from "@/lib/options";
import type { LoadedDocument } from "@/lib/loadDocument";

/** One picture placed on a sheet. Positions are in millimetres from the top-left. */
export type PlacedItem = {
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** true = fill the box (crop edges), false = fit inside it. */
  cover: boolean;
  /** Draw a thin dashed outline (cutting guide for cards and photos). */
  guide?: boolean;
};

export type SheetLayout = { items: PlacedItem[] };

export type DocSet = { main: LoadedDocument | null; back: LoadedDocument | null };

export type LayoutResult =
  | { error: string }
  | {
      sheets: SheetLayout[];
      widthMm: number;
      heightMm: number;
      landscape: boolean;
      paperLabel: string;
      badge: string;
    };

const CARD = { w: 85.6, h: 54 }; // standard ID-1 card (Aadhaar, PAN, licence...)
const PASSPORT = { w: 35, h: 45 };

/** Work out every sheet of paper and what goes where, for any print type. */
export function buildLayout(docs: DocSet, o: PrintOptions): LayoutResult {
  const main = docs.main;
  if (!main || main.pages.length === 0) return { error: "Upload a file first" };

  const type = o.printType;
  const paper = PAPER_SIZES[o.paperSize];
  const first = main.pages[0];

  const autoLandscape =
    type === "photo" ? first.width > first.height : type === "document" && o.frontBack ? true : type === "document" && first.width > first.height;
  const landscape =
    o.orientation === "landscape" || (o.orientation === "auto" && autoLandscape);
  const W = landscape ? paper.h : paper.w;
  const H = landscape ? paper.w : paper.h;
  const cover = o.fit === "actual";

  const base = { widthMm: W, heightMm: H, landscape, paperLabel: paper.label };

  // ---- Front & back documents: both sides on one sheet -----------------------
  if (type === "document" && o.frontBack) {
    if (!docs.back) return { error: "Upload the back side as well" };
    const pad = 10;
    const gap = 6;
    const side = W >= H;
    const cw = side ? (W - 2 * pad - gap) / 2 : W - 2 * pad;
    const ch = side ? H - 2 * pad : (H - 2 * pad - gap) / 2;
    const items: PlacedItem[] = [
      { src: first.src, x: pad, y: pad, w: cw, h: ch, cover },
      {
        src: docs.back.pages[0].src,
        x: side ? pad + cw + gap : pad,
        y: side ? pad : pad + ch + gap,
        w: cw,
        h: ch,
        cover,
      },
    ];
    return { ...base, sheets: [{ items }], badge: "Front & Back Side-by-Side" };
  }

  // ---- Plain documents: page range + pages per sheet --------------------------
  if (type === "document") {
    const range = parsePageRange(o.pageRange, main.pages.length);
    if ("error" in range) return { error: range.error };
    const pages = range.pages.map((n) => main.pages[n - 1]);

    const per = o.pagesPerSheet;
    const cols = per === 1 ? 1 : per === 4 ? 2 : landscape ? 2 : 1;
    const rows = per === 1 ? 1 : per === 4 ? 2 : landscape ? 1 : 2;
    const pad = per === 1 ? 0 : 6;
    const gap = per === 1 ? 0 : 4;
    const cw = (W - 2 * pad - (cols - 1) * gap) / cols;
    const ch = (H - 2 * pad - (rows - 1) * gap) / rows;

    const sheets: SheetLayout[] = [];
    for (let i = 0; i < pages.length; i += per) {
      const items = pages.slice(i, i + per).map((p, j) => ({
        src: p.src,
        x: pad + (j % cols) * (cw + gap),
        y: pad + Math.floor(j / cols) * (ch + gap),
        w: cw,
        h: ch,
        cover,
      }));
      sheets.push({ items });
    }
    return {
      ...base,
      sheets,
      badge: per === 1 ? (pages.length === 1 ? "Single Page" : `${pages.length} pages`) : `${per} per sheet`,
    };
  }

  // ---- ID card: card-sized front (and back) -----------------------------------
  if (type === "idcard") {
    const two = o.frontBack;
    if (two && !docs.back) return { error: "Upload the back side as well" };
    const gap = two ? 8 : 0;
    const sideBySide = two && 2 * CARD.w + 10 <= W - 10;
    const needW = two ? (sideBySide ? 2 * CARD.w + 10 : CARD.w) : CARD.w;
    const needH = two ? (sideBySide ? CARD.h : 2 * CARD.h + gap) : CARD.h;
    const s = Math.min(1, (W - 10) / needW, (H - 10) / needH);
    const cw = CARD.w * s;
    const ch = CARD.h * s;

    const totalW = sideBySide ? 2 * cw + 10 : cw;
    const totalH = two && !sideBySide ? 2 * ch + gap : ch;
    const x0 = (W - totalW) / 2;
    const y0 = W > 150 && H > 250 ? 20 : (H - totalH) / 2; // top of an A4 page, centred on small paper

    const items: PlacedItem[] = [{ src: first.src, x: x0, y: y0, w: cw, h: ch, cover, guide: true }];
    if (two && docs.back) {
      items.push({
        src: docs.back.pages[0].src,
        x: sideBySide ? x0 + cw + 10 : x0,
        y: sideBySide ? y0 : y0 + ch + gap,
        w: cw,
        h: ch,
        cover,
        guide: true,
      });
    }
    return { ...base, sheets: [{ items }], badge: two ? "Front & Back Side-by-Side" : "Single Card" };
  }

  // ---- Photo print: the picture fills the sheet -------------------------------
  if (type === "photo") {
    return {
      ...base,
      sheets: [{ items: [{ src: first.src, x: 0, y: 0, w: W, h: H, cover }] }],
      badge: `Photo ${paper.label}`,
    };
  }

  // ---- Passport photos: a grid of 35x45 mm pictures ---------------------------
  const margin = 8;
  const gap = 3;
  const cols = Math.max(1, Math.floor((W - 2 * margin + gap) / (PASSPORT.w + gap)));
  const rows = Math.max(1, Math.floor((H - 2 * margin + gap) / (PASSPORT.h + gap)));
  const perSheet = cols * rows;
  const total = o.passportCount;
  const gridW = cols * PASSPORT.w + (cols - 1) * gap;
  const x0 = (W - gridW) / 2;

  const sheets: SheetLayout[] = [];
  for (let placed = 0; placed < total; placed += perSheet) {
    const n = Math.min(perSheet, total - placed);
    sheets.push({
      items: Array.from({ length: n }, (_, k) => ({
        src: first.src,
        x: x0 + (k % cols) * (PASSPORT.w + gap),
        y: margin + Math.floor(k / cols) * (PASSPORT.h + gap),
        w: PASSPORT.w,
        h: PASSPORT.h,
        cover: true,
        guide: true,
      })),
    });
  }
  return { ...base, sheets, badge: `${total} passport photos (35x45 mm)` };
}
