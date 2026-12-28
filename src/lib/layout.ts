import { PAPER_SIZES, parsePageRange, type PrintOptions } from "@/lib/options";
import type { LoadedDocument } from "@/lib/loadDocument";

type Page = LoadedDocument["pages"][number];

/** Work out which pages go on which sheet, and the sheet size in mm. */
export function buildSheets(doc: LoadedDocument, options: PrintOptions) {
  const range = parsePageRange(options.pageRange, doc.pages.length);
  if ("error" in range) return { error: range.error } as const;

  const selected = range.pages.map((n) => doc.pages[n - 1]);
  const first = selected[0];
  const landscape =
    options.orientation === "landscape" ||
    (options.orientation === "auto" && !!first && first.width > first.height);

  const per = options.pagesPerSheet;
  const sheets: Page[][] = [];
  for (let i = 0; i < selected.length; i += per) sheets.push(selected.slice(i, i + per));

  const paper = PAPER_SIZES[options.paperSize];
  return {
    sheets,
    landscape,
    paper,
    widthMm: landscape ? paper.h : paper.w,
    heightMm: landscape ? paper.w : paper.h,
  } as const;
}
