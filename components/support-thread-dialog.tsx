"use client";

import { useCallback, useRef, useState } from "react";
import { LoaderCircle, MessageSquare, X } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTimeLabel } from "@/lib/format-date";
import {
  SUPPORT_PRIORITIES, SUPPORT_STATUSES, supportStatusLabels, supportTypeLabels,
  type SupportThread, type SupportIssueStatus, type SupportPriority
} from "@/lib/support-types";

export function SupportStatusBadge({ status }: { status: SupportIssueStatus }) {
  const tone = status === "resolved" ? "success" : status === "dismissed" ? "danger" :
    status === "waiting" || status === "in_progress" ? "warning" : "accent";
  return <StatusBadge tone={tone}>{supportStatusLabels[status]}</StatusBadge>;
}

export function SupportThreadDialog({ issueId, audience }: { issueId: number; audience: "student" | "admin" }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [thread, setThread] = useState<SupportThread | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<"public" | "internal">("public");
  const [status, setStatus] = useState<SupportIssueStatus>("open");
  const [priority, setPriority] = useState<SupportPriority>("normal");
  const endpoint = audience === "admin" ? `/api/admin/issues/${issueId}` : `/api/support/issues/${issueId}`;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || !data.thread) throw new Error(data.message ?? "Unable to load ticket.");
      setThread(data.thread);
      setStatus(data.thread.status);
      setPriority(data.thread.priority);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load ticket.");
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  async function save(assignToMe = false) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: audience === "admin" ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(audience === "admin" ? {
          status, priority, assignToMe, ...(body.trim() ? { body: body.trim(), visibility } : {})
        } : { body: body.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? "Unable to save.");
      setBody("");
      await load();
      window.dispatchEvent(new CustomEvent("support:updated"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button ref={trigger} type="button" className="support-thread-trigger" onClick={() => {
        dialog.current?.showModal();
        setBody("");
        setVisibility("public");
        setThread(null);
        void load();
      }}><MessageSquare size={16} aria-hidden="true" /> Conversation</button>
      <dialog ref={dialog} className="support-thread-dialog" aria-label={`Ticket ${issueId} conversation`} onClose={() => trigger.current?.focus()}>
        <div className="support-thread-header">
          <div><p>Ticket #{issueId}</p><h2>{thread?.title ?? "Conversation"}</h2></div>
          <button type="button" aria-label="Close conversation" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </div>
        <div className="support-thread-body">
          {loading ? <p role="status" className="support-thread-loading"><LoaderCircle size={16} className="animate-spin" /> Loading conversation…</p> : null}
          {error ? <p role="alert" className="support-error">{error}</p> : null}
          {!loading && !thread && error ? <button type="button" className="support-thread-trigger" onClick={() => void load()}>Retry</button> : null}
          {thread ? <>
            <div className="support-thread-meta"><SupportStatusBadge status={thread.status} /><StatusBadge tone="info">{supportTypeLabels[thread.issue_type]}</StatusBadge>
              {audience === "admin" ? <span>Priority: {thread.priority} · {thread.assigned_name ?? "Unassigned"}</span> : null}
            </div>
            <div className="support-message">
              <div className="support-message-heading"><strong>Student report</strong><time>{formatDateTimeLabel(thread.created_at)}</time></div>
              <p>{thread.description}</p>
            </div>
            {thread.messages.map((message) => (
              <div key={message.id} className={`support-message ${message.visibility === "internal" ? "is-internal" : message.author_role === "admin" ? "is-support" : ""}`}>
                <div className="support-message-heading">
                  <strong>{message.visibility === "internal" ? "Internal note" : message.author_role === "admin" ? "Support team" : "Student"}</strong>
                  <time>{formatDateTimeLabel(message.created_at)}</time>
                </div>
                <p>{message.body}</p>
              </div>
            ))}
            <div className="support-composer">
              {audience === "admin" ? <div className="support-composer-settings">
                <label>Status<select value={status} onChange={(event) => setStatus(event.target.value as SupportIssueStatus)}>
                  {SUPPORT_STATUSES.map((value) => <option key={value} value={value}>{supportStatusLabels[value]}</option>)}
                </select></label>
                <label>Priority<select value={priority} onChange={(event) => setPriority(event.target.value as SupportPriority)}>
                  {SUPPORT_PRIORITIES.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
                </select></label>
              </div> : null}
              {audience === "admin" ? <label>
                Message type
                <select value={visibility} onChange={(event) => setVisibility(event.target.value as "public" | "internal")}>
                  <option value="public">Reply to student</option><option value="internal">Internal note</option>
                </select>
              </label> : null}
              <textarea aria-label={visibility === "internal" ? "Internal note" : "Reply"} value={body}
                onChange={(event) => setBody(event.target.value)} maxLength={4000}
                placeholder={visibility === "internal" ? "Only visible to admins" : "Write a reply…"} />
              {audience === "student" && (thread.status === "resolved" || thread.status === "dismissed") ?
                <p className="support-composer-hint">Replying reopens this ticket.</p> : null}
              <div className="support-composer-actions">
                {audience === "admin" ? <button type="button" className="support-thread-trigger" disabled={saving}
                  onClick={() => void save(true)}>Assign to me</button> : null}
                <button type="button" className="support-send" disabled={saving || (audience === "student" && !body.trim())}
                  onClick={() => void save()}>
                  {saving ? "Saving…" : audience === "student" ? "Send reply" : "Save update"}
                </button>
              </div>
            </div>
          </> : null}
        </div>
      </dialog>
    </>
  );
}
