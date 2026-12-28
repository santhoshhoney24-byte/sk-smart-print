import { z } from "zod";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const ACCEPTED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

/** Sheet sizes in millimetres. */
export const PAPER_SIZES = {
  A4: { label: "A4", w: 210, h: 297 },
  A3: { label: "A3", w: 297, h: 420 },
  A5: { label: "A5", w: 148, h: 210 },
  B5: { label: "B5", w: 176, h: 250 },
  Letter: { label: "Letter", w: 215.9, h: 279.4 },
  Legal: { label: "Legal", w: 215.9, h: 355.6 },
  "4x6": { label: "4x6 in", w: 101.6, h: 152.4 },
  "5x7": { label: "5x7 in", w: 127, h: 177.8 },
} as const;

export type PaperSize = keyof typeof PAPER_SIZES;
const PAPER_KEYS = Object.keys(PAPER_SIZES) as [PaperSize, ...PaperSize[]];

export const PRINT_TYPES = ["document", "idcard", "photo", "passport"] as const;
export type PrintType = (typeof PRINT_TYPES)[number];

export const PRINT_TYPE_INFO: Record<
  PrintType,
  { label: string; tamil: string; icon: string }
> = {
  document: { label: "Document / Xerox", tamil: "ஆவணம் / ஜெராக்ஸ்", icon: "fa-file-pdf" },
  idcard: { label: "ID Card", tamil: "அடையாள அட்டை", icon: "fa-id-card" },
  photo: { label: "Photo Print", tamil: "போட்டோ பிரிண்ட்", icon: "fa-image" },
  passport: { label: "Passport Photo", tamil: "பாஸ்போர்ட் அளவு", icon: "fa-user-tie" },
};

/** Which sheet sizes each print type offers (first one is the default). */
export const PAPER_BY_TYPE: Record<PrintType, { value: PaperSize; label: string }[]> = {
  document: [
    { value: "A4", label: "A4 (Standard)" },
    { value: "A3", label: "A3 (Large)" },
    { value: "Legal", label: "Legal" },
    { value: "B5", label: "B5" },
    { value: "Letter", label: "Letter" },
    { value: "A5", label: "A5" },
  ],
  idcard: [
    { value: "A4", label: "A4 (Front & Back Side-by-Side)" },
    { value: "4x6", label: "4x6 Glossy ID Card" },
  ],
  photo: [
    { value: "4x6", label: "4x6 Glossy Photo" },
    { value: "5x7", label: "5x7 Glossy Photo" },
    { value: "A4", label: "A4 Glossy Sheet" },
  ],
  passport: [{ value: "A4", label: "A4 Sheet" }],
};

export const PAPER_LABEL: Record<PrintType, string> = {
  document: "Paper Size / தாள் அளவு",
  idcard: "ID Card Layout",
  photo: "Photo Size / அளவு",
  passport: "Sheet",
};

export const PASSPORT_COUNTS = [8, 12, 16, 32] as const;

export const optionsSchema = z.object({
  printType: z.enum(PRINT_TYPES),
  frontBack: z.boolean(),
  passportCount: z.union([z.literal(8), z.literal(12), z.literal(16), z.literal(32)]),
  copies: z.number().int().min(1).max(99),
  colorMode: z.enum(["color", "bw"]),
  paperSize: z.enum(PAPER_KEYS),
  orientation: z.enum(["portrait", "landscape", "auto"]),
  pageRange: z.string().trim().max(100).nullable(),
  pagesPerSheet: z.union([z.literal(1), z.literal(2), z.literal(4)]),
  fit: z.enum(["fit", "actual"]),
  sides: z.enum(["single", "double"]),
  notes: z.string().trim().max(500).nullable(),
});

export type PrintOptions = z.infer<typeof optionsSchema>;

export const DEFAULT_OPTIONS: PrintOptions = {
  printType: "document",
  frontBack: false,
  passportCount: 8,
  copies: 1,
  colorMode: "bw",
  paperSize: "A4",
  orientation: "auto",
  pageRange: null,
  pagesPerSheet: 1,
  fit: "fit",
  sides: "single",
  notes: null,
};

/** Settings that change when the customer picks a print type. */
export function typeDefaults(type: PrintType): Partial<PrintOptions> {
  const paperSize = PAPER_BY_TYPE[type][0].value;
  switch (type) {
    case "document":
      return { printType: type, paperSize, frontBack: false, pagesPerSheet: 1, orientation: "auto" };
    case "idcard":
      return { printType: type, paperSize, frontBack: true, colorMode: "color", pagesPerSheet: 1, pageRange: null, orientation: "auto" };
    case "photo":
      return { printType: type, paperSize, frontBack: false, colorMode: "color", pagesPerSheet: 1, pageRange: null, orientation: "auto" };
    case "passport":
      return { printType: type, paperSize, frontBack: false, colorMode: "color", pagesPerSheet: 1, pageRange: null, orientation: "portrait" };
  }
}

/** Requests saved before print types existed have no such fields. */
export function withDefaults(o: Partial<PrintOptions>): PrintOptions {
  return { ...DEFAULT_OPTIONS, ...o };
}

export const fileSchema = z.object({
  url: z.url(),
  pathname: z.string().min(1).max(300),
  originalName: z.string().min(1).max(255),
  mimeType: z.enum(ACCEPTED_TYPES),
  sizeBytes: z.number().int().positive().max(MAX_FILE_BYTES),
  pageCount: z.number().int().positive().max(2000).nullable(),
});

export const createRequestSchema = z
  .object({
    customer: z.object({
      name: z.string().trim().min(2).max(80),
      phone: z
        .string()
        .trim()
        .regex(/^\+?[0-9 ()-]{7,18}$/, "Enter a valid phone number"),
    }),
    file: fileSchema,
    backFile: fileSchema.nullish(),
    options: optionsSchema,
  })
  .refine((d) => (d.options.frontBack ? !!d.backFile : !d.backFile), {
    message: "Back side file does not match the Front & Back setting",
  });

export type CreateRequestInput = z.infer<typeof createRequestSchema>;

/**
 * Parse a page range like "1-3,5" against a total page count.
 * Returns the sorted, de-duplicated 1-based page numbers, or an error message.
 * An empty / null range means "all pages".
 */
export function parsePageRange(
  input: string | null,
  total: number,
): { pages: number[] } | { error: string } {
  const all = Array.from({ length: total }, (_, i) => i + 1);
  if (!input || !input.trim()) return { pages: all };

  const set = new Set<number>();
  for (const raw of input.split(",")) {
    const part = raw.trim();
    if (!part) continue;
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!m) return { error: `"${part}" is not a valid page or range` };
    const start = Number(m[1]);
    const end = m[2] ? Number(m[2]) : start;
    if (start < 1 || end < start) return { error: `"${part}" is not a valid range` };
    if (end > total) return { error: `Page ${end} is out of range (document has ${total})` };
    for (let p = start; p <= end; p++) set.add(p);
  }
  if (set.size === 0) return { error: "Enter at least one page" };
  return { pages: [...set].sort((a, b) => a - b) };
}
