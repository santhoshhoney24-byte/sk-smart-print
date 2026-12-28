import { z } from "zod";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const ACCEPTED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const PAPER_SIZES = {
  A4: { label: "A4", w: 210, h: 297 },
  A3: { label: "A3", w: 297, h: 420 },
  A5: { label: "A5", w: 148, h: 210 },
  Letter: { label: "Letter", w: 215.9, h: 279.4 },
  Legal: { label: "Legal", w: 215.9, h: 355.6 },
} as const;

export type PaperSize = keyof typeof PAPER_SIZES;

export const optionsSchema = z.object({
  copies: z.number().int().min(1).max(99),
  colorMode: z.enum(["color", "bw"]),
  paperSize: z.enum(["A4", "A3", "A5", "Letter", "Legal"]),
  orientation: z.enum(["portrait", "landscape", "auto"]),
  pageRange: z.string().trim().max(100).nullable(),
  pagesPerSheet: z.union([z.literal(1), z.literal(2), z.literal(4)]),
  fit: z.enum(["fit", "actual"]),
  sides: z.enum(["single", "double"]),
  notes: z.string().trim().max(500).nullable(),
});

export type PrintOptions = z.infer<typeof optionsSchema>;

export const DEFAULT_OPTIONS: PrintOptions = {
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

export const fileSchema = z.object({
  url: z.url(),
  pathname: z.string().min(1).max(300),
  originalName: z.string().min(1).max(255),
  mimeType: z.enum(ACCEPTED_TYPES),
  sizeBytes: z.number().int().positive().max(MAX_FILE_BYTES),
  pageCount: z.number().int().positive().max(2000).nullable(),
});

export const createRequestSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ()-]{7,18}$/, "Enter a valid phone number"),
  }),
  file: fileSchema,
  options: optionsSchema,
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
