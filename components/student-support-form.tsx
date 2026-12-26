"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { useToast } from "@/components/toast-provider";

const issueTypeOptions = [
  { value: "wrong_data", label: "Wrong data" },
  { value: "missing_record", label: "Missing record" },
  { value: "link_problem", label: "Link problem" },
  { value: "account_issue", label: "Account issue" },
  { value: "other", label: "Other" }
] as const;

export function StudentSupportForm() {
  const { pushToast } = useToast();
  const [issueType, setIssueType] = useState<(typeof issueTypeOptions)[number]["value"]>("wrong_data");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);

    try {
      const response = await fetch("/api/support/issues", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          issueType,
          title,
          description
        })
      });

      const payload = (await response.json().catch(() => null)) as
        | { message?: string }
        | null;

      if (!response.ok) {
        throw new Error(payload?.message ?? "Unable to submit the issue.");
      }

      setTitle("");
      setDescription("");
      setIssueType("wrong_data");
      pushToast({
        tone: "success",
        title: payload?.message ?? "Issue submitted.",
        description: "Your report is now visible in the support queue for review."
      });
      window.dispatchEvent(
        new CustomEvent("student-support-issues:refresh", {
          detail: { resetToFirstPage: true }
        })
      );
    } catch (error) {
      pushToast({
        tone: "error",
        title: "Unable to submit issue",
        description: error instanceof Error ? error.message : "Unable to submit the issue."
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="student-support-form" onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
        <label className="student-support-field">
          <span>Issue type</span>
        <select
          value={issueType}
          onChange={(event) => setIssueType(event.target.value as typeof issueType)}
          className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink"
          disabled={pending}
        >
          {issueTypeOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        </label>
        <label className="student-support-field">
        <span>Title</span>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink"
          placeholder="Short issue title"
          required minLength={4} maxLength={160}
          disabled={pending}
        />
        </label>
      </div>

      <label className="student-support-field">
      <span>Description</span>
      <textarea
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        className="min-h-36 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink"
        placeholder="Describe what is wrong, missing, or blocked. Include semester or subject code if relevant."
        required minLength={10} maxLength={4000}
        disabled={pending}
      />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
          <span>{pending ? "Submitting..." : "Submit issue"}</span>
        </button>
      </div>
    </form>
  );
}
