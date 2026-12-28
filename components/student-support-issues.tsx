"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { SupportStatusBadge, SupportThreadDialog } from "@/components/support-thread-dialog";
import { formatDateTimeLabel } from "@/lib/format-date";
import { supportTypeLabels } from "@/lib/support-types";
import type { StudentSupportIssueRow } from "@/lib/queries/support";

export function StudentSupportIssues() {
  const [issues, setIssues] = useState<StudentSupportIssueRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const pageSize = 10;

  useEffect(() => {
    const refresh = () => { setPage(1); setRevision((value) => value + 1); };
    window.addEventListener("student-support-issues:refresh", refresh);
    const refreshConversation = () => setRevision((value) => value + 1);
    window.addEventListener("support:updated", refreshConversation);
    return () => {
      window.removeEventListener("student-support-issues:refresh", refresh);
      window.removeEventListener("support:updated", refreshConversation);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    fetch(`/api/support/issues?page=${page}&pageSize=${pageSize}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message ?? "Unable to load tickets.");
        if (!controller.signal.aborted) { setIssues(data.rows ?? []); setTotal(data.totalCount ?? 0); }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load tickets.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, revision]);

  if (loading) return <p role="status" className="support-thread-loading"><LoaderCircle size={16} className="animate-spin" /> Loading tickets…</p>;
  if (error) return <div><p role="alert" className="support-error">{error}</p><button className="support-thread-trigger" onClick={() => setRevision((value) => value + 1)}>Retry</button></div>;
  return <div className="support-ticket-list">
    {issues.length ? issues.map((issue) => <article key={issue.id} className="support-ticket-card" data-status={issue.status}>
      <div className="support-ticket-top">
        <div className="support-ticket-heading">
          <p className="support-ticket-id">Issue {issue.display_number} · {formatDateTimeLabel(issue.created_at)}</p>
          <h3>{issue.title}</h3>
        </div>
        <SupportThreadDialog
          issueId={issue.id}
          displayNumber={issue.display_number}
          audience="student"
          hasNewMessage={issue.last_reply_role === "admin" && issue.status !== "resolved" && issue.status !== "dismissed"}
        />
      </div>
      <div className="support-ticket-badges">
        <SupportStatusBadge status={issue.status} />
        <StatusBadge tone="info">{supportTypeLabels[issue.issue_type]}</StatusBadge>
      </div>
    </article>) : <p className="support-empty">You haven’t submitted any tickets yet.</p>}
    {total > pageSize ? <div className="support-pagination">
      <span>Page {page} of {Math.ceil(total / pageSize)}</span>
      <button className="support-thread-trigger" disabled={page <= 1} onClick={() => { setLoading(true); setPage(page - 1); }}>Previous</button>
      <button className="support-thread-trigger" disabled={page * pageSize >= total} onClick={() => { setLoading(true); setPage(page + 1); }}>Next</button>
    </div> : null}
  </div>;
}
