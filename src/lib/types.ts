import type { PrintOptions } from "@/lib/options";

export type RequestStatus = "pending" | "accepted" | "printed" | "rejected";

export type RequestFileDTO = {
  pathname: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  pageCount: number | null;
};

export type PrintRequestDTO = {
  _id: string;
  token: string;
  customer: { name: string; phone: string };
  file: RequestFileDTO;
  /** Back side (Front & Back requests only). */
  backFile?: RequestFileDTO | null;
  /** Requests saved before print types existed may lack some fields; use withDefaults(). */
  options: Partial<PrintOptions>;
  status: RequestStatus;
  rejectReason: string | null;
  createdAt: string;
  acceptedAt: string | null;
  printedAt: string | null;
};
