"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/status-badge";
import { SupportStatusBadge, SupportThreadDialog } from "@/components/support-thread-dialog";
import { formatDateTimeLabel } from "@/lib/format-date";
import { supportTypeLabels } from "@/lib/support-types";
import type { AdminSupportIssueRow } from "@/lib/queries/support";

export function AdminSupportIssuesBoard({ issues }: { issues: AdminSupportIssueRow[] }) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener("support:updated", refresh);
    return () => window.removeEventListener("support:updated", refresh);
  }, [router]);

  return <div className="support-ticket-list">
    {issues.length ? issues.map((issue) => <article key={issue.id} className="support-ticket-card" data-status={issue.status}>
      <div className="support-ticket-top">
        <div className="support-ticket-heading">
          <p className="support-ticket-id">Issue {issue.id} · {formatDateTimeLabel(issue.created_at)}</p>
          <h3>{issue.title}</h3>
          <p className="support-ticket-subtitle">{issue.student_name ?? issue.display_name ?? issue.email}{issue.roll_no ? ` · ${issue.roll_no}` : ""}</p>
        </div>
        <SupportThreadDialog
          issueId={issue.id}
          audience="admin"
          hasNewMessage={issue.last_reply_role === "student" && issue.status !== "resolved" && issue.status !== "dismissed"}
        />
      </div>
      <div className="support-ticket-badges">
        <SupportStatusBadge status={issue.status} />
        <StatusBadge tone="info">{supportTypeLabels[issue.issue_type]}</StatusBadge>
        <span className={`support-priority is-${issue.priority}`}>{issue.priority} priority</span>
      </div>
    </article>) : <p className="support-empty">No tickets match this queue.</p>}
  </div>;
}
