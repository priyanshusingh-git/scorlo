"use client";

import { useRef } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useDismissDetails } from "@/components/use-dismiss-details";
import { SUPPORT_PRIORITIES, SUPPORT_STATUSES, supportStatusLabels } from "@/lib/support-types";

export function IssueFilterControl({ status, priority, query, pageSize }: {
  status: string; priority: string; query: string; pageSize: number;
}) {
  const panel = useRef<HTMLDetailsElement>(null);
  useDismissDetails(panel);
  const active = Number(Boolean(status)) + Number(Boolean(priority)) + Number(Boolean(query));
  return <details ref={panel} className="user-filter-panel issue-filter-control">
    <summary aria-label={active ? `Filters, ${active} active` : "Filters"}>
      <SlidersHorizontal size={17} aria-hidden="true" /><span>Filters</span>
      {active ? <span className="user-filter-count">{active}</span> : null}
    </summary>
    <form className="user-filter-options" action="/admin/issues" method="get">
      <label>Search<input name="q" defaultValue={query} placeholder="Issue, student or roll number" maxLength={160} /></label>
      <label>Status<select name="status" defaultValue={status}>
        <option value="">All statuses</option>
        {SUPPORT_STATUSES.map(value => <option key={value} value={value}>{supportStatusLabels[value]}</option>)}
      </select></label>
      <label>Priority<select name="priority" defaultValue={priority}>
        <option value="">All priorities</option>
        {SUPPORT_PRIORITIES.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
      </select></label>
      <input type="hidden" name="pageSize" value={pageSize} />
      <div className="issue-filter-actions">
        <a href={`/admin/issues?pageSize=${pageSize}`}>Clear</a>
        <button type="submit" className="support-send">Apply</button>
      </div>
    </form>
  </details>;
}
