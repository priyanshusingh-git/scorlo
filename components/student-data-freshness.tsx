"use client";


import { formatDateTimeLabel } from "@/lib/format-date";

export function StudentDataFreshness({ updatedAt }: { updatedAt: string | null }) {
  if (!updatedAt) return null;

  return (
    <div className="surface-2 rounded-[1.2rem] border border-line px-4 py-3 text-sm text-slate">
      Academic data last updated{" "}
      <span className="font-semibold text-ink">
        {formatDateTimeLabel(updatedAt)}
      </span>
    </div>
  );
}
