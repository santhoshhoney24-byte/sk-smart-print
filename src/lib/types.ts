import type { PrintOptions } from "@/lib/options";

export type RequestStatus = "pending" | "accepted" | "printed" | "rejected";

export type PrintRequestDTO = {
  _id: string;
  token: string;
  customer: { name: string; phone: string };
  file: {
    pathname: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    pageCount: number | null;
  };
  options: PrintOptions;
  status: RequestStatus;
  rejectReason: string | null;
  createdAt: string;
  acceptedAt: string | null;
  printedAt: string | null;
};
