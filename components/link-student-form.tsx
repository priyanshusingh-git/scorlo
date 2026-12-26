"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronRight, Hash, LoaderCircle } from "lucide-react";
import { useToast } from "@/components/toast-provider";

type LinkState = {
  student_link_id: number | null;
  status: "linked" | "pending_data" | "rejected" | null;
  roll_no: string | null;
  student_id: number | null;
};

function formatDob(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

function toDateInputValue(dob: string) {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dob);
  if (!match) return "";
  const [, dayStr, monthStr, yearStr] = match;
  const day = Number(dayStr);
  const month = Number(monthStr);
  const year = Number(yearStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return "";
  }
  return `${yearStr}-${monthStr}-${dayStr}`;
}

export function LinkStudentForm({ link, onboarding = false }: {
  link: LinkState | null;
  onboarding?: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const datePicker = useRef<HTMLInputElement>(null);
  const [rollNo, setRollNo] = useState(link?.roll_no ?? "");
  const [dob, setDob] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!consent) {
      setError("Please authorize academic record retrieval to continue.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/link-student", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rollNo, dob })
      });
      const payload = await response.json().catch(() => null) as
        { message?: string; details?: string; link?: LinkState } | null;
      if (!response.ok) {
        throw new Error(payload?.details ? `${payload.message ?? "Unable to link record."} (${payload.details})` :
          payload?.message ?? "Unable to link your academic record.");
      }
      pushToast({
        tone: payload?.link?.status === "linked" ? "success" : "info",
        title: payload?.message ?? "Academic link updated."
      });
      setDob("");
      setConsent(false);
      if (onboarding && payload?.link?.status === "linked") router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to link your academic record.");
    } finally {
      setPending(false);
    }
  }

  const dateValue = toDateInputValue(dob);

  return (
    <form onSubmit={handleSubmit} className="onboarding-form">
      <label className="onboarding-field">
        <span>AKTU roll number</span>
        <span className="onboarding-input-wrap">
          <Hash size={18} aria-hidden="true" />
          <input type="text" inputMode="numeric" value={rollNo} onChange={(event) => setRollNo(event.target.value)}
            placeholder="Enter roll number" minLength={8} maxLength={32} required disabled={pending} />
        </span>
      </label>
      <div className="onboarding-field">
        <label htmlFor="student-dob">Date of birth</label>
        <div className="onboarding-input-wrap">
          <input id="student-dob" type="text" inputMode="numeric" value={dob}
            onChange={(event) => setDob(formatDob(event.target.value))}
            placeholder="DD-MM-YYYY" pattern="[0-9]{2}-[0-9]{2}-[0-9]{4}" maxLength={10} required disabled={pending} />
          <input ref={datePicker} type="date" value={dateValue} tabIndex={-1} aria-hidden="true"
            className="onboarding-date-picker" onChange={(event) => {
              const [year, month, day] = event.target.value.split("-");
              if (year && month && day) setDob(`${day}-${month}-${year}`);
            }} />
          <button type="button" className="onboarding-calendar" aria-label="Choose date of birth" disabled={pending}
            onClick={() => {
              const picker = datePicker.current;
              if (!picker) return;
              if (typeof picker.showPicker === "function") picker.showPicker();
              else { picker.focus(); picker.click(); }
            }}><CalendarDays size={18} aria-hidden="true" /></button>
        </div>
        <small>Use day, month and year.</small>
      </div>
      <label className="onboarding-consent">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} disabled={pending} required />
        <span>I authorize Scorlo to retrieve and process my academic records and confirm this roll number belongs to me.</span>
      </label>
      {error ? <p className="onboarding-error" role="alert">{error}</p> : null}
      <button className="onboarding-submit" type="submit" disabled={pending}>
        {pending ? <LoaderCircle size={18} className="animate-spin" /> : null}
        {pending ? "Linking record…" : "Link academic record"}
        {!pending ? <ChevronRight size={18} aria-hidden="true" /> : null}
      </button>
    </form>
  );
}
