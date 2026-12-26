"use client";

import { useRef, useState } from "react";
import { LayoutGrid, List, SlidersHorizontal } from "lucide-react";
import { useDismissDetails } from "@/components/use-dismiss-details";
import { SectionBlock } from "@/components/section-block";
import { formatBranchLabel } from "@/lib/branch-label";
import type { BranchAnalyticsPayload } from "@/lib/queries/branch-analytics";

type Filters = BranchAnalyticsPayload["filters"];
type Row = BranchAnalyticsPayload["leaderboard"][number];

export function BranchAnalyticsControls({ filters, scoped }: { filters: Filters; scoped: boolean }) {
  const panel = useRef<HTMLDetailsElement>(null);
  useDismissDetails(panel);
  const active = Number(Boolean(filters.selected_institute)) + Number(Boolean(filters.selected_course)) + Number(Boolean(filters.selected_batch));
  return <details ref={panel} className="user-filter-panel branch-controls">
    <summary aria-label="Filters"><SlidersHorizontal size={17} aria-hidden="true" /><span>Filters</span>{active ? <span className="user-filter-count">{active}</span> : null}</summary>
    <form className="user-filter-options" method="GET">
      {scoped ? <>
        <input type="hidden" name="institute" value={filters.selected_institute ?? ""} />
        <input type="hidden" name="course" value={filters.selected_course ?? ""} />
      </> : <>
        <label>Institute<select name="institute" defaultValue={filters.selected_institute ?? ""}>
          <option value="">All institutes</option>
          {filters.options.institutes.map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>
        <label>Course<select name="course" defaultValue={filters.selected_course ?? ""}>
          <option value="">All courses</option>
          {filters.options.courses.map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>
      </>}
      <label>Batch<select name="batch" defaultValue={filters.selected_batch ? String(filters.selected_batch) : ""}>
        <option value="">All batches</option>
        {filters.options.batches.map(value => <option key={value} value={value}>Batch {value}</option>)}
      </select></label>
      <button type="submit" className="branch-apply-filter">Apply filters</button>
    </form>
  </details>;
}

function metric(value: string | null, suffix = "") {
  return value ? `${value}${suffix}` : "—";
}

export function BranchLeaderboardViews({ rows, scoped, scopedRow }: {
  rows: Row[]; scoped: boolean; scopedRow: Row | null;
}) {
  const [view, setView] = useState<"table" | "cards">("table");
  const visibleRows = scoped ? (scopedRow ? [scopedRow] : []) : rows;
  const metrics = (row: Row) => [
    ["Students", String(row.total_students)], ["Average CGPA", metric(row.average_cgpa)],
    ["Average percentage", metric(row.average_percentage, "%")],
    ["No backs", String(row.students_without_backs)], ["With backs", String(row.students_with_backs)],
    ["No-back rate", metric(row.no_back_rate, "%")], ["CGPA rank", String(row.cgpa_rank ?? "—")],
    ["Percentage rank", String(row.percentage_rank ?? "—")], ["No-back rank", String(row.no_back_rate_rank ?? "—")]
  ];
  return <SectionBlock title={scoped ? "Your branch" : "Branch leaderboard"} actions={
      <div className="staff-view-switch branch-view-switch" role="group" aria-label="Branch leaderboard view">
        <button type="button" aria-label="Table view" aria-pressed={view === "table"} onClick={() => setView("table")}><List size={14} /></button>
        <button type="button" aria-label="Card view" aria-pressed={view === "cards"} onClick={() => setView("cards")}><LayoutGrid size={14} /></button>
      </div>
  }>
    <div className="branch-views">
    {view === "table" ? <div className="batch-table-scroll branch-table-scroll" role="region" aria-label="Branch leaderboard" tabIndex={0}>
      <table className="batch-table">
        <thead><tr><th scope="col">Branch</th><th scope="col">Students</th><th scope="col">Avg CGPA</th><th scope="col">Avg %</th><th scope="col">No backs</th><th scope="col">With backs</th><th scope="col">No-back rate</th><th scope="col">CGPA rank</th><th scope="col">% rank</th><th scope="col">No-back rank</th></tr></thead>
        <tbody>{visibleRows.map(row => <tr key={row.branch_name}>
          <th scope="row">{formatBranchLabel(row.branch_name)}</th>
          {metrics(row).map(([label, value]) => <td key={label}>{value}</td>)}
        </tr>)}</tbody>
      </table>
    </div> : <div className="branch-card-grid">{visibleRows.map(row => <article className="branch-leaderboard-card" key={row.branch_name}>
      <div className="branch-card-heading"><h3>{formatBranchLabel(row.branch_name)}</h3></div>
      <dl className="branch-card-metrics">{metrics(row).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </article>)}</div>}
    </div>
  </SectionBlock>;
}
