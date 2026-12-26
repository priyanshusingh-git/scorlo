"use client";

import { useRef } from "react";
import { Ellipsis, X } from "lucide-react";
import type { BranchAnalyticsBatchLeaderboardRow } from "@/lib/queries/branch-analytics";

function metric(value: string | null, suffix = "") {
  return value ? `${value}${suffix}` : "—";
}

function BatchDetails({ row }: { row: BranchAnalyticsBatchLeaderboardRow }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const details = [
    ["Students", String(row.total_students)],
    ["Average CGPA", metric(row.average_cgpa)],
    ["Average percentage", metric(row.average_percentage, "%")],
    ["No backs", String(row.students_without_backs)],
    ["With backs", String(row.students_with_backs)],
    ["No-back rate", metric(row.no_back_rate, "%")],
    ["CGPA rank", String(row.cgpa_rank ?? "—")],
    ["Percentage rank", String(row.percentage_rank ?? "—")],
    ["No-back rate rank", String(row.no_back_rate_rank ?? "—")]
  ];

  return <>
    <button ref={trigger} type="button" className="batch-details-trigger" aria-label={`Details for batch ${row.passing_year}`} onClick={() => dialog.current?.showModal()}>
      <Ellipsis size={18} aria-hidden="true" />
    </button>
    <dialog ref={dialog} className="batch-details-dialog" aria-label={`Batch ${row.passing_year} details`} onClose={() => trigger.current?.focus()}>
      <header><h3>Batch {row.passing_year}</h3><button type="button" aria-label="Close details" onClick={() => dialog.current?.close()}><X size={18} /></button></header>
      <dl>{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </dialog>
  </>;
}

export function BatchLeaderboardTable({ rows }: { rows: BranchAnalyticsBatchLeaderboardRow[] }) {
  return <div className="batch-table-scroll" role="region" aria-label="Batch leaderboard" tabIndex={0}>
    <table className="batch-table">
      <thead><tr><th scope="col">Batch</th><th scope="col">Students</th><th scope="col">Avg CGPA</th><th scope="col">Avg %</th><th scope="col">Details</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.passing_year}>
        <th scope="row">{row.passing_year}</th><td>{row.total_students}</td><td>{metric(row.average_cgpa)}</td><td>{metric(row.average_percentage, "%")}</td><td><BatchDetails row={row} /></td>
      </tr>)}</tbody>
    </table>
  </div>;
}
