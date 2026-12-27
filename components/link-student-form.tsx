"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronRight, Hash, IdCard, LifeBuoy, LoaderCircle, Lock } from "lucide-react";
import { useToast } from "@/components/toast-provider";

type LinkState = {
  student_link_id: number | null;
  status: "linked" | "pending_data" | "rejected" | null;
  roll_no: string | null;
  student_id: number | null;
  locked?: boolean;
  attempts_left?: number;
};

type LinkApiResponse = {
  ok?: boolean;
  message?: string;
  details?: string;
  link?: LinkState | null;
  needsEnrollment?: boolean;
  attemptsLeft?: number;
  locked?: boolean;
  pendingAdmin?: boolean;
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
  const [enrollmentNo, setEnrollmentNo] = useState("");
  const [needsEnrollment, setNeedsEnrollment] = useState(false);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(
    typeof link?.attempts_left === "number" ? link.attempts_left : null
  );
  const [locked, setLocked] = useState(Boolean(link?.locked));
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setInfo("");
    if (locked) {
      setError("Maximum verification attempts reached. Admin verification is required.");
      return;
    }
    if (!consent) {
      setError("Please authorize academic record retrieval to continue.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/link-student", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rollNo,
          dob,
          ...(needsEnrollment && enrollmentNo.trim() ? { enrollmentNo: enrollmentNo.trim() } : {})
        })
      });
      const payload = (await response.json().catch(() => null)) as LinkApiResponse | null;

      if (typeof payload?.attemptsLeft === "number") {
        setAttemptsLeft(payload.attemptsLeft);
      }
      if (payload?.locked || payload?.pendingAdmin) {
        setLocked(true);
      }

      if (!response.ok) {
        const msg = payload?.details
          ? `${payload.message ?? "Unable to link record."} (${payload.details})`
          : payload?.message ?? "Unable to link your academic record.";
        setError(msg);
        if (payload?.pendingAdmin || payload?.locked) {
          pushToast({ tone: "info", title: msg });
          router.refresh();
        }
        return;
      }

      if (payload?.needsEnrollment) {
        setNeedsEnrollment(true);
        setInfo(payload.message ?? "Please enter your enrollment number to verify.");
        return;
      }

      pushToast({
        tone: payload?.link?.status === "linked" ? "success" : "info",
        title: payload?.message ?? "Academic link updated."
      });
      setDob("");
      setEnrollmentNo("");
      setNeedsEnrollment(false);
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

  if (locked) {
    return (
      <div className="onboarding-form">
        <p className="onboarding-error" role="alert">
          <Lock size={14} aria-hidden="true" style={{ display: "inline", marginRight: 6, verticalAlign: "text-bottom" }} />
          {error || "Admin verification required. Your account has been locked from further linking attempts."}
        </p>
        <Link href="/support" className="onboarding-submit" style={{ textDecoration: "none" }}>
          <LifeBuoy size={17} aria-hidden="true" /> Contact support
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="onboarding-form">
      <label className="onboarding-field">
        <span>AKTU roll number</span>
        <span className="onboarding-input-wrap">
          <Hash size={18} aria-hidden="true" />
          <input
            type="text"
            inputMode="numeric"
            value={rollNo}
            onChange={(event) => {
              setRollNo(event.target.value);
              if (needsEnrollment) {
                setNeedsEnrollment(false);
                setEnrollmentNo("");
                setInfo("");
              }
            }}
            placeholder="Enter roll number"
            minLength={8}
            maxLength={32}
            required
            disabled={pending || locked}
          />
        </span>
      </label>
      <div className="onboarding-field">
        <label htmlFor="student-dob">Date of birth</label>
        <div className="onboarding-input-wrap">
          <input id="student-dob" type="text" inputMode="numeric" value={dob}
            onChange={(event) => setDob(formatDob(event.target.value))}
            placeholder="DD-MM-YYYY" pattern="[0-9]{2}-[0-9]{2}-[0-9]{4}" maxLength={10} required disabled={pending || locked} />
          <input ref={datePicker} type="date" value={dateValue} tabIndex={-1} aria-hidden="true"
            className="onboarding-date-picker" onChange={(event) => {
              const [year, month, day] = event.target.value.split("-");
              if (year && month && day) setDob(`${day}-${month}-${year}`);
            }} />
          <button type="button" className="onboarding-calendar" aria-label="Choose date of birth" disabled={pending || locked}
            onClick={() => {
              const picker = datePicker.current;
              if (!picker) return;
              if (typeof picker.showPicker === "function") picker.showPicker();
              else { picker.focus(); picker.click(); }
            }}><CalendarDays size={18} aria-hidden="true" /></button>
        </div>
        <small>Use day, month and year.</small>
      </div>
      {needsEnrollment ? (
        <label className="onboarding-field">
          <span>Enrollment number</span>
          <span className="onboarding-input-wrap">
            <IdCard size={18} aria-hidden="true" />
            <input
              type="text"
              inputMode="numeric"
              value={enrollmentNo}
              onChange={(event) => setEnrollmentNo(event.target.value)}
              placeholder="Enter enrollment number"
              minLength={8}
              maxLength={32}
              required
              disabled={pending || locked}
            />
          </span>
          <small>Required because your college email is not on file yet.</small>
        </label>
      ) : null}
      <label className="onboarding-consent">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} disabled={pending || locked} required />
        <span>I authorize Scorlo to retrieve and process my academic records and confirm this roll number belongs to me.</span>
      </label>
      {info ? <p className="onboarding-hint" role="status">{info}</p> : null}
      {error ? <p className="onboarding-error" role="alert">{error}</p> : null}
      {locked ? (
        <p className="onboarding-error" role="alert">
          <Lock size={14} aria-hidden="true" style={{ display: "inline", marginRight: 6, verticalAlign: "text-bottom" }} />
          Admin verification required. Your account has been locked after 3 failed attempts.
        </p>
      ) : attemptsLeft !== null && attemptsLeft < 3 ? (
        <small style={{ color: "var(--danger, #b91c1c)" }}>
          {attemptsLeft} verification {attemptsLeft === 1 ? "attempt" : "attempts"} remaining.
        </small>
      ) : null}
      <button className="onboarding-submit" type="submit" disabled={pending || locked}>
        {pending ? <LoaderCircle size={18} className="animate-spin" /> : null}
        {locked ? "Admin verification required" : pending ? "Verifying record…" : needsEnrollment ? "Verify & link record" : "Link academic record"}
        {!pending && !locked ? <ChevronRight size={18} aria-hidden="true" /> : null}
      </button>
    </form>
  );
}
