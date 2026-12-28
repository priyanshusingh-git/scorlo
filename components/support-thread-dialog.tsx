"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageSquare, LoaderCircle, X } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTimeLabel } from "@/lib/format-date";
import {
  SUPPORT_PRIORITIES, SUPPORT_STATUSES, supportStatusLabels, supportTypeLabels,
  type SupportThread, type SupportIssueStatus, type SupportPriority
} from "@/lib/support-types";

export function SupportStatusBadge({ status }: { status: SupportIssueStatus }) {
  const tone = status === "resolved" ? "success" : status === "dismissed" ? "danger" :
    status === "in_progress" ? "warning" : "accent";
  return <StatusBadge tone={tone}>{supportStatusLabels[status] ?? "In progress"}</StatusBadge>;
}

export function SupportThreadDialog({
  issueId,
  displayNumber,
  audience,
  hasNewMessage = false
}: {
  issueId: number;
  displayNumber?: number;
  audience: "student" | "admin";
  hasNewMessage?: boolean;
}) {
  const issueLabel = audience === "student" && displayNumber !== undefined ? `Issue ${displayNumber}` : `Issue ${issueId}`;
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [thread, setThread] = useState<SupportThread | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [reply, setReply] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<SupportIssueStatus>("open");
  const [priority, setPriority] = useState<SupportPriority>("normal");
  const endpoint = audience === "admin" ? `/api/admin/issues/${issueId}` : `/api/support/issues/${issueId}`;

  const load = useCallback(async (preserveSettings = false) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as { thread?: SupportThread; message?: string } | null;
      if (!response.ok || !data?.thread) throw new Error(data?.message ?? "Unable to load issue.");
      setThread(data.thread);
      if (!preserveSettings) {
        setStatus(data.thread.status);
        setPriority(data.thread.priority);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load issue.");
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  const threadStatus = thread?.status;
  useEffect(() => {
    if (!isOpen || !threadStatus || threadStatus === "resolved" || threadStatus === "dismissed") return;
    const controller = new AbortController();
    async function refreshConversation() {
      try {
        const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const data = (await response.json().catch(() => null)) as { thread?: SupportThread } | null;
        if (!controller.signal.aborted && data?.thread) setThread(data.thread);
      } catch {
        // The next refresh can retry without interrupting a draft.
      }
    }
    const timer = window.setInterval(() => void refreshConversation(), 15000);
    return () => { window.clearInterval(timer); controller.abort(); };
  }, [endpoint, isOpen, threadStatus]);

  async function save() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, priority })
      });
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) throw new Error(data?.message ?? "Unable to save issue.");
      window.dispatchEvent(new CustomEvent("support:updated"));
      if (status === "resolved" || status === "dismissed") dialog.current?.close();
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save issue.");
    } finally {
      setSaving(false);
    }
  }

  async function sendReply() {
    if (!reply.trim()) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: reply.trim() })
      });
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) throw new Error(data?.message ?? "Unable to send reply.");
      setReply("");
      await load(true);
      window.dispatchEvent(new CustomEvent("support:updated"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send reply.");
    } finally {
      setSending(false);
    }
  }

  const closed = thread?.status === "resolved" || thread?.status === "dismissed";
  return <>
    <button ref={trigger} type="button" className="support-thread-trigger" onClick={() => {
      setThread(null);
      setReply("");
      dialog.current?.showModal();
      setIsOpen(true);
      void load();
    }}>
      <span className="support-chat-icon">
        <MessageSquare size={16} aria-hidden="true" />
        {hasNewMessage ? <span className="support-chat-dot" aria-label="New message" /> : null}
      </span>
      Chat
    </button>
    <dialog ref={dialog} className="support-thread-dialog" aria-label={`${issueLabel} details`} onClose={() => { setIsOpen(false); trigger.current?.focus(); }}>
      <div className="support-thread-header">
        <div><p>{issueLabel}</p><h2>{thread?.title ?? "Issue details"}</h2></div>
        <button type="button" aria-label="Close details" onClick={() => dialog.current?.close()}><X size={20} /></button>
      </div>
      <div className="support-thread-body">
        {loading ? <p role="status" className="support-thread-loading"><LoaderCircle size={16} className="animate-spin" /> Loading details…</p> : null}
        {error ? <p role="alert" className="support-error">{error}</p> : null}
        {!loading && !thread && error ? <button className="support-thread-trigger" onClick={() => void load()}>Retry</button> : null}
        {thread ? <>
          <div className="support-thread-meta"><SupportStatusBadge status={thread.status} /><StatusBadge tone="info">{supportTypeLabels[thread.issue_type]}</StatusBadge>
            <span>{thread.priority} priority</span>
          </div>
          <div className="support-message">
            <div className="support-message-heading"><strong>Original report</strong><time>{formatDateTimeLabel(thread.created_at)}</time></div>
            <p>{thread.description}</p>
          </div>
          {thread.messages.length ? <section className="support-history">
            <h3>Conversation</h3>
            {thread.messages.map(message => <div key={message.id} className={`support-message ${message.visibility === "internal" ? "is-internal" : message.author_role === "admin" ? "is-support" : ""}`}>
              <div className="support-message-heading"><strong>{message.visibility === "internal" ? "Internal note" : message.author_role === "admin" ? "Support team" : "Student"}</strong>
                <time>{formatDateTimeLabel(message.created_at)}</time></div>
              <p>{message.body}</p>
            </div>)}
          </section> : null}
          {!closed ? <form className="support-composer" onSubmit={event => { event.preventDefault(); void sendReply(); }}>
            <label>Reply<textarea value={reply} onChange={event => setReply(event.target.value)}
              maxLength={4000} placeholder="Write a reply…" disabled={sending} /></label>
            <div className="support-composer-actions">
              <button type="submit" className="support-send" disabled={sending || !reply.trim()}>{sending ? "Sending…" : "Send reply"}</button>
            </div>
          </form> : null}
          {audience === "admin" && !closed ? <div className="support-composer">
            <h3>Manage issue</h3>
            <div className="support-composer-settings">
              <label>Status<select value={status} onChange={event => setStatus(event.target.value as SupportIssueStatus)}>
                {SUPPORT_STATUSES.map(value => <option key={value} value={value}>{supportStatusLabels[value]}</option>)}
              </select></label>
              <label>Priority<select value={priority} onChange={event => setPriority(event.target.value as SupportPriority)}>
                {SUPPORT_PRIORITIES.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
              </select></label>
            </div>
            <p className="support-composer-hint">Resolved and dismissed issues are closed to further updates.</p>
            <div className="support-composer-actions">
              <button type="button" className="support-send" disabled={saving || (status === thread.status && priority === thread.priority)} onClick={() => void save()}>
                {saving ? "Saving…" : status === "resolved" ? "Resolve and close" : status === "dismissed" ? "Dismiss and close" : "Save update"}
              </button>
            </div>
          </div> : null}
          {closed ? <p className="support-closed-note">This issue is closed.</p> : null}
          {closed && reply.trim() ? <div className="support-composer">
            <label>Your unsent draft<textarea readOnly value={reply} /></label>
            <p className="support-composer-hint">This issue was closed while you were typing. Copy your draft above if you need to keep it.</p>
          </div> : null}
        </> : null}
      </div>
    </dialog>
  </>;
}
