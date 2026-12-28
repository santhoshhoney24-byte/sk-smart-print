import type { RequestStatus } from "@/lib/types";

const styles: Record<RequestStatus, string> = {
  pending: "bg-blue-100 text-royal border-blue-200",
  accepted: "bg-amber-100 text-amber-800 border-amber-300",
  printed: "bg-emerald-100 text-emerald-700 border-emerald-200",
  rejected: "bg-red-100 text-red-700 border-red-200",
};

const labels: Record<RequestStatus, string> = {
  pending: "Pending",
  accepted: "Printing",
  printed: "Printed",
  rejected: "Rejected",
};

export default function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}
